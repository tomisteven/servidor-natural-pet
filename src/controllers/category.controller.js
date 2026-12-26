const Category = require('../models/Category.model');
const Product = require('../models/Product.model');

const escapeRegex = (text = '') => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const categoryController = {
    getAll: async (req, res) => {
        try {
            const categories = await Category.find({ isActive: true })
                .sort({ orden: -1, name: 1 })
                .lean();

            // Contar productos activos (no eliminados) por categoría para el panel
            const counts = await Product.aggregate([
                { $match: { isDeleted: false } },
                { $group: { _id: '$categoria', count: { $sum: 1 } } }
            ]);
            const countMap = new Map(counts.map(item => [item._id, item.count]));

            res.json(categories.map(cat => ({
                ...cat,
                productCount: countMap.get(cat.name) || 0
            })));
        } catch (error) {
            res.status(500).json({ message: 'Error al obtener categorías', error: error.message });
        }
    },

    create: async (req, res) => {
        try {
            const name = (req.body.name || '').toString().trim();
            if (!name) {
                return res.status(400).json({ message: 'El nombre de la categoría es obligatorio' });
            }
            const { description } = req.body;

            const existing = await Category.findOne({ name: { $regex: new RegExp(`^${escapeRegex(name)}$`, 'i') } });
            if (existing) {
                if (!existing.isActive) {
                    // Reactivar categoría: las nuevas se ubican al final
                    if (!(Number(existing.orden) > 0)) {
                        const last = await Category.findOne({ isActive: true }).sort({ orden: 1 }).select('orden').lean();
                        existing.orden = Math.min(Number(last?.orden) || 0, 0) - 1;
                    }
                    existing.isActive = true;
                    if (description) existing.description = description;
                    await existing.save();
                    return res.status(200).json({ ...existing.toObject(), productCount: 0 });
                }
                return res.status(400).json({ message: 'La categoría ya existe' });
            }

            // Las categorías nuevas aparecen al final (el admin puede reordenarlas)
            const last = await Category.findOne({ isActive: true }).sort({ orden: 1 }).select('orden').lean();
            const baseOrden = Number.isFinite(Number(last?.orden)) ? Number(last.orden) : 0;
            const newCategory = new Category({ name, description, orden: baseOrden - 1 });
            await newCategory.save();
            res.status(201).json({ ...newCategory.toObject(), productCount: 0 });
        } catch (error) {
            res.status(500).json({ message: 'Error al crear categoría', error: error.message });
        }
    },

    reorder: async (req, res) => {
        try {
            const { orderedIds } = req.body;
            if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
                return res.status(400).json({ message: 'Debe proporcionar el orden de las categorías' });
            }

            const categories = await Category.find({ _id: { $in: orderedIds } }).select('_id orden').lean();
            if (categories.length === 0) {
                return res.status(404).json({ message: 'Categorías no encontradas' });
            }

            const sortedValues = categories
                .map(c => Number(c.orden) || 0)
                .sort((a, b) => b - a);

            const existingIds = new Set(categories.map(c => c._id.toString()));
            const ops = [];
            let valueIndex = 0;
            for (const id of orderedIds) {
                if (!existingIds.has(id.toString())) continue;
                ops.push({
                    updateOne: {
                        filter: { _id: id },
                        update: { $set: { orden: sortedValues[valueIndex] ?? 0 } }
                    }
                });
                valueIndex++;
            }

            if (ops.length > 0) await Category.bulkWrite(ops);
            res.json({ success: true, message: 'Orden de categorías actualizado', updated: ops.length });
        } catch (error) {
            res.status(500).json({ message: 'Error al reordenar categorías', error: error.message });
        }
    },

    delete: async (req, res) => {
        try {
            const { id } = req.params;
            const category = await Category.findByIdAndUpdate(id, { isActive: false }, { new: true });
            if (!category) {
                return res.status(404).json({ message: 'Categoría no encontrada' });
            }
            res.json({ message: 'Categoría eliminada' });
        } catch (error) {
            res.status(500).json({ message: 'Error al eliminar categoría', error: error.message });
        }
    }
};

module.exports = categoryController;
