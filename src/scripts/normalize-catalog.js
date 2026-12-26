/**
 * Script: normalize-catalog.js
 * Deja el catálogo listo para el modelo de venta:
 *  - Categorías: ALIMENTO PARA PERRO / ALIMENTO PARA GATOS / ACCESORIOS
 *  - esAlimento coherente con la categoría
 *  - precioXKilo derivado (precioLista / kilos) cuando no fue cargado a mano
 *
 * Uso: node src/scripts/normalize-catalog.js
 */

const fs = require('fs');
const path = require('path');
const Product = require('../models/Product.model');
const Category = require('../models/Category.model');
const Settings = require('../models/Settings.model');
const connectDB = require('../config/db');

// Grupos del sistema original que corresponden a accesorios / cuidado (no alimento)
const ACCESSORY_GROUPS = new Set([
    'COLLARES', 'CADENAS', 'CORREAS', 'BOZALES', 'ARNES/PRETAL', 'PULVERIZADORES',
    'SHULET PECES', 'HUESOS CUERO', 'GOLOSINA FINA', 'CUCHAS', 'TRANSPORTADORAS',
    'COMEDEROS', 'VENENOS RATAS', 'TRAMPERA RATAS', 'HORMIGAS HUAGRO', 'HORMIGAS HORTAL',
    'AMBIENTE GLACOXAN', 'VENENO CUCHARACHAS', 'DERRIBANTES', 'FERTILIZANTES',
    'DESINFECTANTES', 'PILETAS CLORO', 'PILETAS ACCESORIOS', 'PIPETAS POWER',
    'PIPETAS F.LINE', 'PIPETAS FIPRO', 'TALCOS', 'CURABICHERA', 'MEDICAMENTOS',
    'ANTIPARASITARIOS', 'OSSPRET', 'NEXGARD', 'JAULAS', 'JUGUETES', 'POLARES',
    'ALMOHADONES CLARITA', 'ALMOHADONES LEO', 'ALMOHADON NADIA', 'BELLEZA',
    'SANITARIO', 'PAÑOPET'
]);

/** Mapa SKU -> grupo original (arti_gru.json). Permite categorizar mucho mejor que por palabras. */
const buildSkuGroupMap = () => {
    try {
        const raw = fs.readFileSync(path.join(__dirname, '../../arti_gru.json'), 'utf8').trim();
        const arr = JSON.parse('[' + raw.replace(/\}\s*\{/g, '},{') + ']');
        let currentGroup = '';
        const map = {};
        for (const item of arr) {
            if (!item) continue;
            if (item.Id_Articulo === 'Grupo') {
                currentGroup = (item.Column4 || '').toString().trim().toUpperCase();
                continue;
            }
            if (item.Id_Articulo && item['Descripción'] && currentGroup) {
                map[String(item.Id_Articulo).trim()] = currentGroup;
            }
        }
        return map;
    } catch (error) {
        return {};
    }
};

const KEYWORDS_GATO = [
    'GATO', 'GATOS', 'GATIT', 'GATITO', 'URINARY', 'CAT ', ' CAT', 'FELIN',
    'WHISKAS', 'FELIX', 'FRISKIES'
];

const KEYWORDS_ACCESORIOS = [
    'COLLAR', 'CORREA', 'ARNÉS', 'ARNES', 'CAMA', 'JUGUETE', 'SNACK', 'DENTAL',
    'DENTASTIX', 'BISCROCK', 'RODEO', 'POUCH', 'LATA', 'GOLOSINA', 'PREMIO',
    'SHAMPOO', 'ANTIPARASIT', 'PIPETA', 'ANTIPULGAS', 'BOLSA', 'COMEDERO',
    'BEBEDERO', 'CEPILLO', 'PEINE', 'RASQUETA', 'ALICATE', 'JAULA', 'TRANSPORTADORA',
    'ALMOHAD', 'SHAMPO', 'TALCO', 'JABON', 'PERFUME', 'JUGUET', 'PELOTA', 'HUESO',
    'BAZAR', 'HIGIEN', 'SANITARIO', 'PAÑO', 'ARENA'
];

const CATEGORIAS = ['ALIMENTO PARA PERRO', 'ALIMENTO PARA GATOS', 'ACCESORIOS'];

function clasificarProducto(nombre = '', grupo = '') {
    const g = grupo.toUpperCase();
    const n = nombre.toUpperCase();
    // 1) Los grupos de accesorios / cuidado mandan siempre (aunque el nombre diga "gato")
    if (g && ACCESSORY_GROUPS.has(g)) return 'ACCESORIOS';
    // 2) Palabras de gato en el nombre (Whiskas, Felix, etc.) o en el grupo
    if (KEYWORDS_GATO.some(kw => n.includes(kw)) || g.includes('GATO')) return 'ALIMENTO PARA GATOS';
    // 3) Sin grupo original: detectar accesorios por nombre
    if (!g && KEYWORDS_ACCESORIOS.some(kw => n.includes(kw))) return 'ACCESORIOS';
    return 'ALIMENTO PARA PERRO';
}

const normalizeCatalog = async () => {
    try {
        await connectDB();
        console.log('Conectado a MongoDB');

        const products = await Product.find({});
        console.log(`Productos a procesar: ${products.length}`);
        const skuGroupMap = buildSkuGroupMap();

        const contadores = Object.fromEntries(CATEGORIAS.map(c => [c, 0]));
        let kiloPricesSet = 0;
        let withKiloPrice = 0;

        const ops = products.map(product => {
            const grupo = skuGroupMap[String(product.sku || '').trim()] || '';
            const categoria = clasificarProducto(product.nombre, grupo);
            contadores[categoria]++;

            const esAlimento = categoria !== 'ACCESORIOS';

            let precioXKilo = Number(product.precioXKilo) || 0;
            if (esAlimento && precioXKilo <= 0 && product.kilos > 0 && product.precioLista > 0) {
                precioXKilo = Math.round(product.precioLista / product.kilos);
                kiloPricesSet++;
            }
            if (!esAlimento) precioXKilo = 0;
            if (esAlimento && precioXKilo > 0) withKiloPrice++;

            return {
                updateOne: {
                    filter: { _id: product._id },
                    update: { $set: { categoria, esAlimento, precioXKilo } }
                }
            };
        });

        if (ops.length > 0) {
            const result = await Product.bulkWrite(ops);
            console.log(`Productos modificados: ${result.modifiedCount}`);
        }

        // Categorías activas: solo las 3 del nuevo modelo, con orden inicial
        const hasCategoryOrder = (await Category.countDocuments({ orden: { $gt: 0 } })) > 0;
        await Category.updateMany({ name: { $nin: CATEGORIAS } }, { $set: { isActive: false } });
        for (let i = 0; i < CATEGORIAS.length; i++) {
            const name = CATEGORIAS[i];
            const existing = await Category.findOne({ name });
            const set = { name, isActive: true };
            if (!hasCategoryOrder && !(Number(existing?.orden) > 0)) {
                set.orden = CATEGORIAS.length - i; // PERRO primero, GATOS, ACCESORIOS
            }
            await Category.findOneAndUpdate(
                { name },
                { $set: set },
                { upsert: true, new: true }
            );
        }

        // Orden inicial de productos (solo para los que aún no tienen orden manual)
        const allProducts = await Product.find({}).select('_id orden createdAt').lean();
        const alreadyOrdered = allProducts.filter(p => Number(p.orden) > 0);
        const unordered = allProducts
            .filter(p => !(Number(p.orden) > 0))
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt) || String(a._id).localeCompare(String(b._id)));

        if (unordered.length > 0) {
            const base = alreadyOrdered.length > 0
                ? Math.min(...alreadyOrdered.map(p => Number(p.orden))) - 1
                : unordered.length;
            const orderOps = unordered.map((p, i) => ({
                updateOne: {
                    filter: { _id: p._id },
                    update: { $set: { orden: base - i } }
                }
            }));
            await Product.bulkWrite(orderOps);
            console.log(`Orden inicial asignado a ${unordered.length} productos`);
        }

        // Asegurar la configuración de grilla en Settings (sin pisar valores válidos)
        const settings = await Settings.findOne();
        if (!settings) {
            await Settings.create({
                suggestedPricePercentage: 10,
                wholesaleMinQuantity: 10,
                gridColumnsDesktop: 5,
                gridColumnsMobile: 2
            });
        } else {
            const updates = {};
            if (![3, 4, 5, 6].includes(Number(settings.gridColumnsDesktop))) updates.gridColumnsDesktop = 5;
            if (![1, 2].includes(Number(settings.gridColumnsMobile))) updates.gridColumnsMobile = 2;
            if (Object.keys(updates).length > 0) {
                await Settings.updateOne({ _id: settings._id }, { $set: updates });
            }
        }

        console.log('Distribución de categorías:');
        Object.entries(contadores).forEach(([cat, count]) => console.log(`  ${cat}: ${count}`));
        console.log(`precioXKilo derivado en ${kiloPricesSet} productos (total con precio por kilo: ${withKiloPrice})`);
        console.log('Catálogo normalizado con éxito.');

        process.exit(0);
    } catch (error) {
        console.error('Error normalizando catálogo:', error);
        process.exit(1);
    }
};

normalizeCatalog();
