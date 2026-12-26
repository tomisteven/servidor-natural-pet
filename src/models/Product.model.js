const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
    nombre: {
        type: String,
        required: [true, 'El nombre es obligatorio'],
        trim: true
    },
    slug: {
        type: String,
        unique: true,
        index: true,
        lowercase: true,
        trim: true
    },
    descripcion: {
        type: String,
        default: ''
    },
    sku: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    precioMenor: {
        type: Number,
        default: 0,
        min: 0
    },
    precioMayor: {
        type: Number,
        default: 0,
        min: 0
    },
    precioLista: {
        type: Number,
        default: 0,
        min: 0
    },
    precio: {
        type: Number,
        default: 0,
        min: 0
    },
    precioCard: {
        type: Number,
        min: 0
    },
    precioXKilo: {
        type: Number,
        default: 0,
        min: 0
    },
    stock: {
        type: Number,
        default: 0,
        min: 0
    },
    // Posición manual del producto en el catálogo (mayor = aparece primero)
    orden: {
        type: Number,
        default: 0,
        index: true
    },
    categoria: {
        type: String,
        default: 'General',
        index: true
    },
    kilos: {
        type: Number,
        default: 0
    },
    esAlimento: {
        type: Boolean,
        default: true
    },
    imagenes: [{
        type: String
    }],
    isExclusive: {
        type: Boolean,
        default: false
    },
    precioExclusivo: {
        type: Number,
        min: 0,
        default: null
    },
    isActive: {
        type: Boolean,
        default: true
    },
    isDeleted: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});

// Índice para búsqueda de texto
productSchema.index({ nombre: 'text', descripcion: 'text', categoria: 'text', sku: 'text' });

const Product = mongoose.model('Product', productSchema);

module.exports = Product;
