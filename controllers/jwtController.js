require('dotenv').config();
const jwt = require('jsonwebtoken');

const getJwt = async (req, res) => {
    try {
        if (!process.env.ACCESS_TOKEN_SECRET) {
            return res.status(500).json({
                success: false,
                message: 'Server is misconfigured: ACCESS_TOKEN_SECRET is not set'
            });
        }

        const { email } = req.body || {};

        if (!email || typeof email !== 'string') {
            return res.status(400).json({
                success: false,
                message: 'email is required to issue a token'
            });
        }

        // Only sign a minimal, controlled payload (do not blindly sign the whole body)
        const token = jwt.sign(
            { email: email.toLowerCase().trim() },
            process.env.ACCESS_TOKEN_SECRET,
            { expiresIn: '1d' }
        );

        return res.status(200).json({ token });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: err.message
        });
    }
};

module.exports = { getJwt };
