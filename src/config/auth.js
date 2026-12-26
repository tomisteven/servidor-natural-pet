/**
 * Configuración central de autenticación.
 * En producción es obligatorio definir JWT_SECRET en las variables de entorno.
 * En desarrollo se usa una clave local para no bloquear el arranque.
 */
const getJwtSecret = () => {
    if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
    if (process.env.NODE_ENV === 'production') {
        throw new Error('JWT_SECRET no está configurado en las variables de entorno');
    }
    return 'naturalpet_dev_secret_key';
};

const getJwtExpire = () => process.env.JWT_EXPIRE || '30d';

module.exports = { getJwtSecret, getJwtExpire };
