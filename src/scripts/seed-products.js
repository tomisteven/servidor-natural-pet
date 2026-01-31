const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const Product = require('../models/Product.model');
const connectDB = require('../config/db');

const seedProducts = async () => {
    try {
        await connectDB();

        // Limpiar productos existentes (opcional, pero recomendado para seeding limpio)
        await Product.deleteMany({});
        console.log('Productos antiguos eliminados.');

        const filePath = path.join(__dirname, '../../arti_gru.json');
        let rawData = fs.readFileSync(filePath, 'utf8').trim();

        // El archivo parece tener múltiples objetos JSON uno tras otro, no en un array.
        // Vamos a intentar convertirlo en un array válido de JSON.
        // Si ya empieza con '[', lo parseamos normal.
        let data;
        if (rawData.startsWith('[')) {
            data = JSON.parse(rawData);
        } else {
            // Reemplazar "}\n{" o "}\r\n{" por "},{" para formar un array
            const formattedData = '[' + rawData.replace(/\}\s*\{/g, '},{') + ']';
            data = JSON.parse(formattedData);
        }

        let currentCategory = 'General';
        const productsToInsert = [];

        for (const item of data) {
            if (!item) continue;

            // Detectar Grupo (Categoría)
            if (item.Id_Articulo === 'Grupo') {
                currentCategory = item.Column4 || 'General';
                console.log(`Cambiando a categoría: ${currentCategory}`);
                continue;
            }

            // Ignorar el encabezado de precios
            if (item.Pcio_Vta1 === 'X MENOR') continue;

            // Es un producto
            if (item.Id_Articulo && item.Descripción) {
                const nombre = item.Descripción.trim();
                const sku = item.Id_Articulo.toString().trim();
                const precioMenor = parseFloat(item.Pcio_Vta1) || 0;
                const precioMayor = parseFloat(item.Pcio_Vta2) || 0;
                const precioLista = parseFloat(item.Pcio_Vta3) || 0;

                // Usamos precioMenor como precio base por defecto
                const precio = precioMenor;

                const slug = nombre.toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/(^-|-$)/g, '') + '-' + sku;

                productsToInsert.push({
                    nombre,
                    sku,
                    slug,
                    precioMenor,
                    precioMayor,
                    precioLista,
                    precio,
                    categoria: currentCategory,
                    stock: 100, // Stock por defecto
                    isActive: true,
                    isDeleted: false
                });
            }
        }

        if (productsToInsert.length > 0) {
            await Product.insertMany(productsToInsert);
            console.log(`${productsToInsert.length} productos insertados correctamente.`);
        } else {
            console.log('No se encontraron productos para insertar.');
        }

        console.log('Seeding completado con éxito.');
        process.exit(0);
    } catch (error) {
        console.error('Error durante el seeding:', error);
        process.exit(1);
    }
};

seedProducts();
