const Product = require('../models/Product.model');

class ProductService {
    async createProduct(productData) {
        // Generar slug si no existe
        if (!productData.slug) {
            productData.slug = productData.nombre.toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/(^-|-$)/g, '');
        }
        return await Product.create(productData);
    }

    async getAllProducts(query = {}) {
        const { search, categoria, sort, page = 1, limit = 20, isAdmin = false, exclusive } = query;
        const filter = { isDeleted: false };

        // Si no es admin, solo mostrar activos
        if (!isAdmin) {
            filter.isActive = true;
        }

        // Filtrar productos exclusivos
        if (exclusive === 'true' || exclusive === true) {
            filter.isExclusive = true;
        }

        if (search) {
            filter.nombre = new RegExp(search, 'i');
        }

        if (categoria) {
            filter.categoria = categoria;
        }

        const sortOptions = {};
        if (sort) {
            const [field, order] = sort.split(':');
            sortOptions[field] = order === 'desc' ? -1 : 1;
        } else {
            sortOptions.createdAt = -1;
        }

        const products = await Product.find(filter)
            .sort(sortOptions)
            .limit(limit * 1)
            .skip((page - 1) * limit)
            .exec();

        const count = await Product.countDocuments(filter);

        return {
            products,
            totalPages: Math.ceil(count / limit),
            currentPage: page,
            totalResults: count
        };
    }

    async getProductBySlug(slug) {
        const product = await Product.findOne({ slug, isDeleted: false });
        if (!product) throw new Error('Producto no encontrado');
        return product;
    }

    async updateProduct(id, updateData) {
        const product = await Product.findById(id);
        if (!product) throw new Error('Producto no encontrado');

        // Actualizar campos permitidos
        const allowedFields = ['nombre', 'descripcion', 'sku', 'precio', 'precioMenor', 'precioMayor', 'precioLista', 'precioCard', 'precioXKilo', 'stock', 'categoria', 'imagenes', 'isActive', 'isExclusive', 'precioExclusivo'];
        allowedFields.forEach(field => {
            if (updateData[field] !== undefined) {
                product[field] = updateData[field];
            }
        });

        // Actualizar slug si cambió el nombre
        if (updateData.nombre && updateData.nombre !== product.nombre) {
            product.slug = updateData.nombre.toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/(^-|-$)/g, '');
        }

        return await product.save();
    }

    async deleteProduct(id) {
        // Soft delete
        const product = await Product.findByIdAndUpdate(id, { isDeleted: true }, { new: true });
        if (!product) throw new Error('Producto no encontrado');
        return product;
    }

    async toggleStatus(id) {
        const product = await Product.findById(id);
        if (!product) throw new Error('Producto no encontrado');
        product.isActive = !product.isActive;
        return await product.save();
    }

    async updateProductsCategory(productIds, newCategory) {
        if (!Array.isArray(productIds) || productIds.length === 0) {
            throw new Error('Debe proporcionar un arreglo de productIds');
        }
        if (!newCategory) {
            throw new Error('Debe proporcionar una nueva categoría');
        }

        const result = await Product.updateMany(
            { _id: { $in: productIds } },
            { $set: { categoria: newCategory } }
        );

        return result.modifiedCount;
    }
}

module.exports = new ProductService();
