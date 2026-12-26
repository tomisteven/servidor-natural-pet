const Product = require('../models/Product.model');

const escapeRegex = (text = '') => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const slugify = (text = '') =>
    text
        .toString()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

const buildSlug = (nombre, sku) => {
    const base = slugify(nombre) || 'producto';
    const suffix = slugify(sku || '');
    return suffix ? `${base}-${suffix}` : base;
};

const ALLOWED_UPDATE_FIELDS = [
    'nombre', 'descripcion', 'sku', 'precio', 'precioMenor', 'precioMayor',
    'precioLista', 'precioCard', 'precioXKilo', 'stock', 'categoria', 'kilos',
    'esAlimento', 'imagenes', 'isActive', 'isExclusive', 'precioExclusivo'
];

const SORTABLE_FIELDS = ['nombre', 'precio', 'precioMenor', 'precioMayor', 'stock', 'categoria', 'createdAt', 'updatedAt'];

// Sinónimos / abreviaturas frecuentes en el catálogo (ej: "ROYAL" aparece como "R.C.")
const SEARCH_ALIASES = {
    royal: ['royal', 'r.c.', 'r.c '],
    royalcanin: ['royal', 'r.c.', 'r.c '],
    rc: ['r.c.', 'r.c '],
    proplan: ['proplan', 'pro plan'],
    dogchow: ['dog chow', 'dogchow'],
    oldprince: ['old prince', 'o.p.'],
    coop: ['coop', 'cooperación', 'cooperacion'],
    pedegree: ['pedigree'],
    excellent: ['excellent'],
    eukanuba: ['eukanuba'],
    whiskas: ['whiskas']
};

const buildSearchTerms = (search) => {
    const clean = search.trim();
    const key = clean.toLowerCase().replace(/\s+/g, '');
    const aliases = SEARCH_ALIASES[key] || [];
    return [...new Set([clean, ...aliases])];
};

class ProductService {
    async createProduct(productData) {
        const data = { ...productData };
        if (!data.slug) {
            let slug = buildSlug(data.nombre, data.sku);
            let counter = 1;
            while (await Product.exists({ slug })) {
                slug = `${buildSlug(data.nombre, data.sku)}-${counter++}`;
            }
            data.slug = slug;
        }
        // Los productos nuevos se ubican primero en el catálogo (el admin puede reordenarlos)
        const top = await Product.findOne({}).sort({ orden: -1 }).select('orden').lean();
        data.orden = (Number(top?.orden) || 0) + 1;
        return await Product.create(data);
    }

    async getAllProducts(query = {}, user = null) {
        const isAdmin = user && user.role === 'admin';
        const page = Math.max(1, parseInt(query.page, 10) || 1);
        // Los administradores pueden pedir el catálogo completo (selector de combos)
        const maxLimit = isAdmin ? 5000 : 100;
        const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || 20));
        const search = (query.search || '').toString().trim();
        const { categoria, sort, exclusive } = query;

        const filter = { isDeleted: false };

        // Si no es admin, solo mostrar productos activos
        if (!isAdmin) {
            filter.isActive = true;
        }

        // Productos exclusivos mayoristas: solo usuarios registrados (o admin)
        const wantsExclusive = exclusive === 'true' || exclusive === true;
        if (wantsExclusive) {
            if (!user) {
                return { products: [], totalPages: 0, currentPage: page, totalResults: 0 };
            }
            filter.isExclusive = true;
        }

        if (search) {
            const terms = buildSearchTerms(search);
            filter.$or = terms.flatMap(term => {
                const rx = new RegExp(escapeRegex(term), 'i');
                return [{ nombre: rx }, { sku: rx }, { descripcion: rx }];
            });
        }

        if (categoria) {
            filter.categoria = categoria;
        }

        const sortOptions = {};
        if (sort) {
            const [field, order] = sort.split(':');
            if (SORTABLE_FIELDS.includes(field)) {
                sortOptions[field] = order === 'desc' ? -1 : 1;
            }
        } else {
            // Orden manual definido desde el panel (mayor = primero), luego los más recientes
            sortOptions.orden = -1;
            sortOptions.createdAt = -1;
        }

        const [products, count] = await Promise.all([
            Product.find(filter)
                .sort(sortOptions)
                .limit(limit)
                .skip((page - 1) * limit)
                .exec(),
            Product.countDocuments(filter)
        ]);

        return {
            products,
            totalPages: Math.ceil(count / limit),
            currentPage: page,
            totalResults: count
        };
    }

    async getProductBySlug(slug, user = null) {
        const isAdmin = user && user.role === 'admin';
        const filter = { slug, isDeleted: false };
        if (!isAdmin) filter.isActive = true;

        const product = await Product.findOne(filter);
        if (!product) throw Object.assign(new Error('Producto no encontrado'), { statusCode: 404 });
        return product;
    }

    async updateProduct(id, updateData) {
        const product = await Product.findById(id);
        if (!product) throw Object.assign(new Error('Producto no encontrado'), { statusCode: 404 });

        ALLOWED_UPDATE_FIELDS.forEach(field => {
            if (updateData[field] !== undefined) {
                product[field] = updateData[field];
            }
        });

        // Actualizar slug si cambió el nombre o el SKU
        if ((updateData.nombre && updateData.nombre !== product.nombre) ||
            (updateData.sku && updateData.sku !== product.sku)) {
            let slug = buildSlug(product.nombre, product.sku);
            let counter = 1;
            // eslint-disable-next-line no-await-in-loop
            while (await Product.exists({ slug, _id: { $ne: product._id } })) {
                slug = `${buildSlug(product.nombre, product.sku)}-${counter++}`;
            }
            product.slug = slug;
        }

        return await product.save();
    }

    async deleteProduct(id) {
        const product = await Product.findByIdAndUpdate(id, { isDeleted: true }, { new: true });
        if (!product) throw Object.assign(new Error('Producto no encontrado'), { statusCode: 404 });
        return product;
    }

    async toggleStatus(id) {
        const product = await Product.findById(id);
        if (!product) throw Object.assign(new Error('Producto no encontrado'), { statusCode: 404 });
        product.isActive = !product.isActive;
        return await product.save();
    }

    async updateProductsCategory(productIds, newCategory) {
        if (!Array.isArray(productIds) || productIds.length === 0) {
            throw Object.assign(new Error('Debe proporcionar un arreglo de productIds'), { statusCode: 400 });
        }
        if (!newCategory) {
            throw Object.assign(new Error('Debe proporcionar una nueva categoría'), { statusCode: 400 });
        }

        const result = await Product.updateMany(
            { _id: { $in: productIds } },
            { $set: { categoria: newCategory } }
        );

        return result.modifiedCount;
    }

    /**
     * Reordena un conjunto de productos (normalmente la página visible del admin).
     * Intercambia los valores de `orden` existentes para mantener el orden global
     * sin afectar al resto del catálogo.
     */
    async reorderProducts(orderedIds) {
        if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
            throw Object.assign(new Error('Debe proporcionar el orden de los productos'), { statusCode: 400 });
        }

        const products = await Product.find({ _id: { $in: orderedIds } }).select('_id orden').lean();
        if (products.length === 0) {
            throw Object.assign(new Error('Productos no encontrados'), { statusCode: 404 });
        }

        // Valores de orden actuales de mayor a menor (incluye ceros para productos sin orden)
        const sortedValues = products
            .map(p => Number(p.orden) || 0)
            .sort((a, b) => b - a);

        const existingIds = new Set(products.map(p => p._id.toString()));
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

        if (ops.length > 0) {
            await Product.bulkWrite(ops);
        }
        return ops.length;
    }

    /** Mueve un producto al primer lugar del catálogo */
    async moveProductToTop(id) {
        const product = await Product.findById(id);
        if (!product || product.isDeleted) {
            throw Object.assign(new Error('Producto no encontrado'), { statusCode: 404 });
        }
        const top = await Product.findOne({}).sort({ orden: -1 }).select('orden').lean();
        product.orden = (Number(top?.orden) || 0) + 1;
        return await product.save();
    }
}

module.exports = new ProductService();
