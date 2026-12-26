const errorHandler = (err, req, res, next) => {
    let statusCode = err.statusCode || (res.statusCode !== 200 ? res.statusCode : 500);
    let message = err.message || 'Error interno del servidor';

    // Mongoose: validación
    if (err.name === 'ValidationError') {
        statusCode = 400;
        message = Object.values(err.errors).map(e => e.message).join('. ');
    }

    // Mongoose: ID inválido
    if (err.name === 'CastError') {
        statusCode = 400;
        message = 'Recurso no encontrado o ID inválido';
    }

    // Mongo: clave duplicada
    if (err.code === 11000) {
        statusCode = 400;
        const field = Object.keys(err.keyPattern || {})[0] || 'campo';
        if (field === 'sku') message = 'Ya existe un producto con ese SKU';
        else if (field === 'slug') message = 'Ya existe un producto con ese nombre/slug';
        else if (field === 'email') message = 'Ya existe un usuario con ese email';
        else if (field === 'code') message = 'Ya existe un cupón con ese código';
        else if (field === 'name') message = 'Ya existe una categoría con ese nombre';
        else message = 'Ya existe un registro con datos duplicados';
    }

    if (res.headersSent) return next(err);

    res.status(statusCode).json({
        success: false,
        message,
        ...(process.env.NODE_ENV !== 'production' ? { stack: err.stack } : {})
    });
};

module.exports = errorHandler;
