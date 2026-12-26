const ProductService = require('../services/product.service');

const createProduct = async (req, res, next) => {
    try {
        const product = await ProductService.createProduct(req.body);
        res.status(201).json(product);
    } catch (error) {
        next(error);
    }
};

const getAllProducts = async (req, res, next) => {
    try {
        const result = await ProductService.getAllProducts(req.query, req.user);
        res.json(result);
    } catch (error) {
        next(error);
    }
};

const getProductBySlug = async (req, res, next) => {
    try {
        const product = await ProductService.getProductBySlug(req.params.slug, req.user);
        res.json(product);
    } catch (error) {
        next(error);
    }
};

const updateProduct = async (req, res, next) => {
    try {
        const product = await ProductService.updateProduct(req.params.id, req.body);
        res.json(product);
    } catch (error) {
        next(error);
    }
};

const deleteProduct = async (req, res, next) => {
    try {
        await ProductService.deleteProduct(req.params.id);
        res.json({ message: 'Producto eliminado correctamente (soft delete)' });
    } catch (error) {
        next(error);
    }
};

const toggleStatus = async (req, res, next) => {
    try {
        const product = await ProductService.toggleStatus(req.params.id);
        res.json(product);
    } catch (error) {
        next(error);
    }
};

const updateBulkCategory = async (req, res, next) => {
    try {
        const { productIds, category } = req.body;
        const modifiedCount = await ProductService.updateProductsCategory(productIds, category);
        res.json({ message: 'Categorías actualizadas correctamente', modifiedCount });
    } catch (error) {
        next(error);
    }
};

const reorderProducts = async (req, res, next) => {
    try {
        const { orderedIds } = req.body;
        const updated = await ProductService.reorderProducts(orderedIds);
        res.json({ success: true, message: 'Orden actualizado', updated });
    } catch (error) {
        next(error);
    }
};

const moveProductToTop = async (req, res, next) => {
    try {
        const product = await ProductService.moveProductToTop(req.params.id);
        res.json({ success: true, message: 'Producto fijado al inicio del catálogo', data: product });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createProduct,
    getAllProducts,
    getProductBySlug,
    updateProduct,
    deleteProduct,
    toggleStatus,
    updateBulkCategory,
    reorderProducts,
    moveProductToTop
};
