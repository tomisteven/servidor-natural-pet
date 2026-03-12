/**
 * Script: assign-categorias.js
 * Asigna categoría a todos los productos según palabras clave en el nombre.
 *
 * Categorías:
 *   - ALIMENTO PARA GATOS
 *   - ALIMENTO PARA PERRO
 *   - ACCESORIOS
 *
 * Uso: node src/scripts/assign-categorias.js
 */

const mongoose = require('mongoose');
const Product = require('../models/Product.model');
const connectDB = require('../config/db');

// ─── Palabras clave para GATOS ────────────────────────────────────────────────
// Si el nombre contiene alguna de estas palabras → ALIMENTO PARA GATOS
const KEYWORDS_GATO = [
    'GATO',
    'GATOS',
    'URINARY',
    'GATIT',
    'GATITO',
    'CAT ',
    ' CAT',
    'FELIN',
    'WHISKAS',
    'FELIX',
    'FRISKIES',
];

// ─── Palabras clave para ACCESORIOS ──────────────────────────────────────────
// Si el nombre contiene alguna de estas palabras → ACCESORIOS
const KEYWORDS_ACCESORIOS = [
    'COLLAR',
    'CORREA',
    'ARNÉS',
    'ARNES',
    'CAMA',
    'JUGUETE',
    'SNACK',
    'DENTAL',
    'DENTASTIX',
    'BISCROCK',
    'RODEO',
    'POUCH',
    'LATA',
    'GOLOSINA',
    'PREMIO',
    'SHAMPOO',
    'ANTIPARASIT',
    'PIPETA',
    'ANTIPULGAS',
    'BOLSA',
];

// ─── Función de clasificación ─────────────────────────────────────────────────
function clasificarProducto(nombre) {
    const nombreUpper = nombre.toUpperCase();

    // Primero verificar si es de GATO (prioridad para disambiguar marcas mixtas)
    if (KEYWORDS_GATO.some(kw => nombreUpper.includes(kw))) {
        return 'ALIMENTO PARA GATOS';
    }

    // Luego verificar si es ACCESORIO
    if (KEYWORDS_ACCESORIOS.some(kw => nombreUpper.includes(kw))) {
        return 'ACCESORIOS';
    }

    // Por defecto: ALIMENTO PARA PERRO
    return 'ALIMENTO PARA PERRO';
}

// ─── Script principal ─────────────────────────────────────────────────────────
const assignCategorias = async () => {
    try {
        await connectDB();
        console.log('✅ Conectado a la base de datos.');

        const products = await Product.find({});
        console.log(`📦 Total de productos encontrados: ${products.length}`);

        let contadores = {
            'ALIMENTO PARA PERRO': 0,
            'ALIMENTO PARA GATOS': 0,
            'ACCESORIOS': 0,
        };

        const bulkOps = products.map(product => {
            const categoria = clasificarProducto(product.nombre);
            contadores[categoria]++;
            return {
                updateOne: {
                    filter: { _id: product._id },
                    update: { $set: { categoria } },
                },
            };
        });

        if (bulkOps.length > 0) {
            const result = await Product.bulkWrite(bulkOps);
            console.log(`\n🎯 Resultado:`);
            console.log(`   Modificados: ${result.modifiedCount}`);
        }

        console.log('\n📊 Distribución de categorías:');
        Object.entries(contadores).forEach(([cat, count]) => {
            console.log(`   ${cat}: ${count} productos`);
        });

        console.log('\n✅ Categorías asignadas correctamente.');
        process.exit(0);
    } catch (error) {
        console.error('❌ Error durante la asignación:', error);
        process.exit(1);
    }
};

assignCategorias();
