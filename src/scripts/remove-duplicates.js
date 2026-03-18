const mongoose = require('mongoose');
const Product = require('../models/Product.model');
const connectDB = require('../config/db');

/**
 * Script para eliminar productos duplicados por nombre.
 * Mantiene el primer producto encontrado y elimina los demás.
 * 
 * Uso: node src/scripts/remove-duplicates.js [--dry-run]
 */

const removeDuplicates = async () => {
    const isDryRun = process.argv.includes('--dry-run');

    try {
        await connectDB();
        console.log('--- Iniciando limpieza de productos duplicados ---');
        if (isDryRun) console.log('MODO SIMULACIÓN (Dry Run) - No se borrará nada.');

        // 1. Agrupar por nombre y contar repeticiones
        const duplicates = await Product.aggregate([
            {
                $group: {
                    _id: "$nombre",
                    count: { $sum: 1 },
                    ids: { $push: "$_id" }
                }
            },
            {
                $match: {
                    count: { $gt: 1 }
                }
            }
        ]);

        console.log(`Se encontraron ${duplicates.length} nombres con duplicados.`);

        let totalDeleted = 0;

        for (const duplicate of duplicates) {
            const name = duplicate._id;
            const allIds = duplicate.ids;
            
            // Mantenemos el primer ID y preparamos el resto para borrar
            const [keepId, ...idsToDelete] = allIds;
            
            console.log(`Producto: "${name}" | Repeticiones: ${duplicate.count} | Manteniendo ID: ${keepId}`);
            
            if (!isDryRun) {
                const result = await Product.deleteMany({ _id: { $in: idsToDelete } });
                totalDeleted += result.deletedCount;
                console.log(`   -> Borrados: ${result.deletedCount}`);
            } else {
                totalDeleted += idsToDelete.length;
                console.log(`   -> Se borrarían: ${idsToDelete.length}`);
            }
        }

        console.log('--------------------------------------------------');
        if (isDryRun) {
            console.log(`Proceso completado (SIMULACIÓN). Se habrían borrado un total de ${totalDeleted} productos.`);
        } else {
            console.log(`Proceso completado. Se borraron un total de ${totalDeleted} productos.`);
        }
        
        process.exit(0);
    } catch (error) {
        console.error('Error durante la limpieza:', error);
        process.exit(1);
    }
};

removeDuplicates();
