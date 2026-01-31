const Category = require('../models/Category.model');

const categoryController = {
    getAll: async (req, res) => {
        try {
            const categories = await Category.find({ isActive: true }).sort({ name: 1 });
            res.json(categories);
        } catch (error) {
            res.status(500).json({ message: 'Error al obtener categorías', error: error.message });
        }
    },

    create: async (req, res) => {
        try {
            const { name, description } = req.body;

            // Check if exists
            const existing = await Category.findOne({ name: { $regex: new RegExp(`^${name}$`, 'i') } });
            if (existing) {
                return res.status(400).json({ message: 'La categoría ya existe' });
            }

            const newCategory = new Category({ name, description });
            await newCategory.save();
            res.status(201).json(newCategory);
        } catch (error) {
            res.status(500).json({ message: 'Error al crear categoría', error: error.message });
        }
    },

    delete: async (req, res) => {
        try {
            const { id } = req.params;
            await Category.findByIdAndUpdate(id, { isActive: false });
            res.json({ message: 'Categoría eliminada' });
        } catch (error) {
            res.status(500).json({ message: 'Error al eliminar categoría', error: error.message });
        }
    }
};

module.exports = categoryController;
