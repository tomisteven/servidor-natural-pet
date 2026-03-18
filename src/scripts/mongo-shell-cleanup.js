/**
 * MongoDB Shell Script to remove duplicate products by name.
 * Compatible with MongoDB Compass (Mongosh) or Mongo Shell.
 * 
 * Instructions:
 * 1. Open MongoDB Compass.
 * 2. Connect to your database.
 * 3. Open the "Mongosh" (bottom left).
 * 4. Paste and run this script.
 */

try {
    const duplicates = db.products.aggregate([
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
    ]).toArray();

    print(`Se encontraron ${duplicates.length} nombres de productos duplicados.`);

    let totalDeleted = 0;

    duplicates.forEach(duplicate => {
        const name = duplicate._id;
        const allIds = duplicate.ids;
        
        // Keep the first ID, delete the rest
        const [keepId, ...idsToDelete] = allIds;
        
        print(`Producto: "${name}" | Repeticiones: ${duplicate.count} | Manteniendo ID: ${keepId}`);
        
        const result = db.products.deleteMany({ _id: { $in: idsToDelete } });
        totalDeleted += result.deletedCount;
        print(`   -> Borrados: ${result.deletedCount}`);
    });

    print('--------------------------------------------------');
    print(`Total de productos eliminados: ${totalDeleted}`);
} catch (e) {
    print(`Error durante la ejecución: ${e}`);
}
