const Settings = require('../models/Settings.model');

const DESKTOP_OPTIONS = [3, 4, 5, 6];
const MOBILE_OPTIONS = [1, 2];

const normalizeSettings = (settings) => {
    if (!settings) return settings;
    const obj = settings.toObject ? settings.toObject() : { ...settings };
    if (obj.wholesaleMinQuantity === undefined || obj.wholesaleMinQuantity === null) {
        obj.wholesaleMinQuantity = 10;
    }
    if (!DESKTOP_OPTIONS.includes(Number(obj.gridColumnsDesktop))) {
        obj.gridColumnsDesktop = 5;
    } else {
        obj.gridColumnsDesktop = Number(obj.gridColumnsDesktop);
    }
    if (!MOBILE_OPTIONS.includes(Number(obj.gridColumnsMobile))) {
        obj.gridColumnsMobile = 2;
    } else {
        obj.gridColumnsMobile = Number(obj.gridColumnsMobile);
    }
    return obj;
};

const getSettings = async (req, res) => {
    try {
        let settings = await Settings.findOne();
        if (!settings) {
            settings = await Settings.create({
                suggestedPricePercentage: 10,
                wholesaleMinQuantity: 10,
                gridColumnsDesktop: 5,
                gridColumnsMobile: 2
            });
        }
        res.json({ success: true, data: normalizeSettings(settings) });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const updateSettings = async (req, res) => {
    try {
        const { suggestedPricePercentage, wholesaleMinQuantity, gridColumnsDesktop, gridColumnsMobile } = req.body;
        let settings = await Settings.findOne();

        if (!settings) {
            settings = new Settings({});
        }
        if (suggestedPricePercentage !== undefined) {
            const value = Number(suggestedPricePercentage);
            if (Number.isNaN(value) || value < 0) {
                return res.status(400).json({ success: false, message: 'El porcentaje sugerido debe ser un número mayor o igual a 0' });
            }
            settings.suggestedPricePercentage = value;
        }
        if (wholesaleMinQuantity !== undefined) {
            const qty = Math.round(Number(wholesaleMinQuantity));
            if (Number.isNaN(qty) || qty < 1) {
                return res.status(400).json({ success: false, message: 'El mínimo mayorista debe ser al menos 1 bolsa' });
            }
            settings.wholesaleMinQuantity = qty;
        }
        if (gridColumnsDesktop !== undefined) {
            const cols = Number(gridColumnsDesktop);
            if (!DESKTOP_OPTIONS.includes(cols)) {
                return res.status(400).json({ success: false, message: 'Las columnas en computadora deben ser 3, 4, 5 o 6' });
            }
            settings.gridColumnsDesktop = cols;
        }
        if (gridColumnsMobile !== undefined) {
            const cols = Number(gridColumnsMobile);
            if (!MOBILE_OPTIONS.includes(cols)) {
                return res.status(400).json({ success: false, message: 'Las columnas en celular deben ser 1 o 2' });
            }
            settings.gridColumnsMobile = cols;
        }

        await settings.save();
        res.json({ success: true, data: normalizeSettings(settings) });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

module.exports = {
    getSettings,
    updateSettings
};
