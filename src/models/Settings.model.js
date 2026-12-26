const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
    suggestedPricePercentage: {
        type: Number,
        default: 10,
        min: 0
    },
    // Cantidad mínima de bolsas cerradas para acceder al precio "X Mayor"
    wholesaleMinQuantity: {
        type: Number,
        default: 10,
        min: 1,
        max: 100
    },
    // Columnas de la grilla de productos en computadora (3 a 6)
    gridColumnsDesktop: {
        type: Number,
        default: 5,
        min: 3,
        max: 6
    },
    // Columnas de la grilla de productos en celular (1 o 2)
    gridColumnsMobile: {
        type: Number,
        default: 2,
        min: 1,
        max: 2
    }
}, {
    timestamps: true
});

const Settings = mongoose.model('Settings', settingsSchema);

module.exports = Settings;
