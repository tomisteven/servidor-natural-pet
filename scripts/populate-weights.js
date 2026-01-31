const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config();

// Fix the require path
const ProductModel = require('../src/models/Product.model');

const populateWeights = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Conectado a MongoDB');

        const products = await ProductModel.find({});
        console.log(`Procesando ${products.length} productos...`);

        let updatedCount = 0;

        for (const product of products) {
            const name = product.nombre.toUpperCase();

            // Regex to match weight patterns: X 15 KG, 15KG, 15 KG, 15 KGS, etc.
            const weightMatch = name.match(/X\s*(\d+(?:\.\d+)?)\s*KG/i) ||
                name.match(/(\d+(?:\.\d+)?)\s*KG/i);

            let kilos = 0;
            if (weightMatch) {
                kilos = parseFloat(weightMatch[1]);
            }

            // Simple heuristic for esAlimento: if it has weight or category is one of the food brands
            const isFood = kilos > 0 || !['ACCESORIOS', 'JUGUETES', 'OTROS'].includes(product.categoria.toUpperCase());

            product.kilos = kilos;
            product.esAlimento = isFood;

            await product.save();
            updatedCount++;

            if (updatedCount % 50 === 0) {
                console.log(`Procesados ${updatedCount} productos...`);
            }
        }

        console.log('Migración completada con éxito.');
        process.exit(0);
    } catch (error) {
        console.error('Error during migration:', error);
        process.exit(1);
    }
};

populateWeights();
