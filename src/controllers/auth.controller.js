const User = require('../models/User.model');
const jwt = require('jsonwebtoken');
const { getJwtSecret, getJwtExpire } = require('../config/auth');

// Obtener token JWT
const getSignedJwtToken = (id) => {
    return jwt.sign({ id }, getJwtSecret(), {
        expiresIn: getJwtExpire()
    });
};

const publicUser = (user) => ({
    id: user._id,
    _id: user._id,
    nombre: user.nombre,
    email: user.email,
    role: user.role,
    points: user.points,
    isActive: user.isActive,
    createdAt: user.createdAt
});

// Enviar respuesta con token
const sendTokenResponse = (user, statusCode, res) => {
    const token = getSignedJwtToken(user._id);

    res.status(statusCode).json({
        success: true,
        token,
        user: publicUser(user)
    });
};

exports.register = async (req, res, next) => {
    try {
        const { nombre, email, password } = req.body;

        const userExists = await User.findOne({ email });
        if (userExists) {
            return res.status(400).json({
                success: false,
                message: 'El usuario ya existe'
            });
        }

        const user = await User.create({ nombre, email, password });
        sendTokenResponse(user, 201, res);
    } catch (error) {
        next(error);
    }
};

exports.login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Por favor proporcione un email y contraseña'
            });
        }

        const user = await User.findOne({ email }).select('+password');

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Credenciales inválidas'
            });
        }

        if (user.isActive === false) {
            return res.status(403).json({
                success: false,
                message: 'Tu cuenta está desactivada. Contactá al administrador.'
            });
        }

        const isMatch = await user.matchPassword(password);

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: 'Credenciales inválidas'
            });
        }

        sendTokenResponse(user, 200, res);
    } catch (error) {
        next(error);
    }
};

exports.getMe = async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id);
        res.status(200).json({
            success: true,
            data: user
        });
    } catch (error) {
        next(error);
    }
};

exports.updateProfile = async (req, res, next) => {
    try {
        const fieldsToUpdate = {};
        if (req.body.nombre) fieldsToUpdate.nombre = req.body.nombre.toString().trim();

        const user = await User.findByIdAndUpdate(req.user.id, fieldsToUpdate, {
            new: true,
            runValidators: true
        });

        res.status(200).json({
            success: true,
            data: user
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Obtener todos los usuarios (Admin)
// @route   GET /api/auth/users
exports.getAllUsers = async (req, res, next) => {
    try {
        const users = await User.find().sort({ createdAt: -1 });
        res.status(200).json({
            success: true,
            count: users.length,
            data: users
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Actualizar puntos de un usuario (Admin)
// @route   PUT /api/auth/users/:id/points
exports.updateUserPoints = async (req, res, next) => {
    try {
        const { points } = req.body;
        const user = await User.findByIdAndUpdate(
            req.params.id,
            { points },
            { new: true, runValidators: true }
        );

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado'
            });
        }

        res.status(200).json({
            success: true,
            data: user
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Crear un usuario (Admin)
// @route   POST /api/auth/users
exports.createUser = async (req, res, next) => {
    try {
        const { nombre, email, password, role = 'user' } = req.body;

        if (!password || password.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'La contraseña debe tener al menos 6 caracteres'
            });
        }

        const userExists = await User.findOne({ email });
        if (userExists) {
            return res.status(400).json({
                success: false,
                message: 'El usuario ya existe con ese email'
            });
        }

        const user = await User.create({
            nombre,
            email,
            password,
            role
        });

        res.status(201).json({
            success: true,
            data: user
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Actualizar un usuario (Admin) — permite cambiar contraseña opcionalmente
// @route   PUT /api/auth/users/:id
exports.updateUser = async (req, res, next) => {
    try {
        const { nombre, email, role, isActive, password } = req.body;

        const user = await User.findById(req.params.id).select('+password');
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado'
            });
        }

        if (nombre !== undefined) user.nombre = nombre;
        if (email !== undefined) user.email = email;
        if (role !== undefined) user.role = role;
        if (typeof isActive === 'boolean') user.isActive = isActive;

        if (password) {
            if (password.length < 6) {
                return res.status(400).json({
                    success: false,
                    message: 'La contraseña debe tener al menos 6 caracteres'
                });
            }
            user.password = password;
        }

        await user.save();

        res.status(200).json({
            success: true,
            data: publicUser(user)
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Eliminar un usuario (Admin)
// @route   DELETE /api/auth/users/:id
exports.deleteUser = async (req, res, next) => {
    try {
        if (req.user && req.user.id.toString() === req.params.id) {
            return res.status(400).json({
                success: false,
                message: 'No podés eliminar tu propia cuenta de administrador'
            });
        }

        const user = await User.findByIdAndDelete(req.params.id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Usuario eliminado correctamente'
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Cambiar estado activo de usuario (Admin)
// @route   PATCH /api/auth/users/:id/status
exports.toggleUserStatus = async (req, res, next) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado'
            });
        }

        if (req.user && req.user.id.toString() === req.params.id) {
            return res.status(400).json({
                success: false,
                message: 'No podés desactivar tu propia cuenta'
            });
        }

        user.isActive = !user.isActive;
        await user.save();

        res.status(200).json({
            success: true,
            data: publicUser(user)
        });
    } catch (error) {
        next(error);
    }
};
