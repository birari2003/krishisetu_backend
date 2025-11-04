// const User = require("../models/User");
// const bcrypt = require("bcryptjs");
// const jwt = require("jsonwebtoken");

// const JWT_SECRET = process.env.JWT_SECRET || "secret123";

// // @desc Signup user
// exports.signup = (req, res) => {
//   const { name, phone, password, role, selected_language } = req.body;

//   if (!name || !phone || !password || !role) {
//     return res.status(400).json({ message: "Name, phone, password, and role are required" });
//   }

//   User.findByPhone(phone, (err, results) => {
//     if (err) return res.status(500).json({ message: "Error checking user" });
//     if (results.length > 0) {
//       return res.status(400).json({ message: "Phone already registered" });
//     }

//     bcrypt.hash(password, 10, (err, hash) => {
//       if (err) return res.status(500).json({ message: "Error hashing password" });

//       User.create(
//         { name, phone, password_hash: hash, role, selected_language },
//         (err, result) => {
//           if (err) return res.status(500).json({ message: "Error creating user" });
//           res.status(201).json({ message: "User registered successfully", userId: result.insertId });
//         }
//       );
//     });
//   });
// };

// // @desc Login user
// exports.login = (req, res) => {
//   const { phone, password } = req.body;
//   console.log("1. Login request received for phone:", phone); // <-- ADD THIS

//   if (!phone || !password) {
//     return res.status(400).json({ message: "Phone and password are required" });
//   }

//   User.findByPhone(phone, (err, results) => {
//     console.log("2. Inside User.findByPhone callback"); // <-- ADD THIS

//     if (err) {
//       console.error("Database error in findByPhone:", err); // <-- ADD THIS
//       return res.status(500).json({ message: "Error finding user" });
//     }

//     if (results.length === 0) {
//       return res.status(404).json({ message: "User not found" });
//     }

//     const user = results[0];
//     console.log("3. User found:", user.name); // <-- ADD THIS

//     bcrypt.compare(password, user.password_hash, (err, isMatch) => {
//       console.log("4. Inside bcrypt.compare callback"); // <-- ADD THIS

//       if (err) return res.status(500).json({ message: "Error comparing password" });
//       if (!isMatch) {
//         return res.status(401).json({ message: "Invalid credentials" });
//       }

//       const token = jwt.sign(
//         { id: user.user_id, phone: user.phone, role: user.role },
//         JWT_SECRET,
//         { expiresIn: "7d" }
//       );

//       // Include role & language in response
//       res.json({
//         message: "Login successful",
//         token,
//         user: {
//           id: user.user_id,
//           name: user.name,
//           phone: user.phone,
//           role: user.role,
//           selected_language: user.selected_language
//         }
//       });
//     });
//   });
// };





// controllers/userController.js

const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "secret123";

// @desc Signup user
exports.signup = async (req, res) => {
  try {
    const { name, phone, password, role, selected_language } = req.body;

    if (!name || !phone || !password || !role) {
      return res.status(400).json({ message: "Name, phone, password, and role are required" });
    }

    const existingUser = await User.findByPhone(phone);
    if (existingUser.length > 0) {
      return res.status(400).json({ message: "Phone already registered" });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    const result = await User.create({ name, phone, password_hash, role, selected_language });
    res.status(201).json({ message: "User registered successfully", userId: result.insertId });

  } catch (err) {
    console.error("Signup Error:", err);
    res.status(500).json({ message: "Server error during signup" });
  }
};

// @desc Login user
exports.login = async (req, res) => {
  try {
    const { phone, password } = req.body;

    if (!phone || !password) {
      return res.status(400).json({ message: "Phone and password are required" });
    }

    const users = await User.findByPhone(phone);
    if (users.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    const user = users[0];

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: user.user_id, phone: user.phone, role: user.role },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      message: "Login successful",
      token,
      user: {
        id: user.user_id,
        name: user.name,
        phone: user.phone,
        role: user.role,
        selected_language: user.selected_language
      }
    });

  } catch (err) {
    console.error("Login Error:", err);
    res.status(500).json({ message: "Server error during login" });
  }
};