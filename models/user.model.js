const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
    {
        username: { type: String, required: true, trim: true, unique: true, minlength: 3 },
        email: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
            unique: true,
            match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email']
        },
        // Stores the bcrypt hash, never the plain password
        password: { type: String, required: true },
        role: { type: String, enum: ['user', 'admin'], default: 'user' }
    },
    { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
