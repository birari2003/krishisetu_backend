const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");
const userRoutes = require("./routes/userRoutes");
const farmerInfoRoutes = require("./routes/farmerInfoRoutes");
const whatsappRoutes = require("./routes/whatsappRoutes");
const { initializeWhatsAppClient } = require('./whatsapp-service'); 
const emailRoutes = require('./routes/emailRoutes');
// const authRoutes = require('./routes/authRoutes');
const mailRoutes = require('./routes/mailRoutes');
const googleUserRoutes = require('./routes/googleUserRoutes');
const rateLimit = require("express-rate-limit");
const helmet = require('helmet');
const morgan = require('morgan');




const app = express();
const PORT = process.env.PORT || 5000;

const limiter = rateLimit({ windowMs: 60 * 1000, max: 50 });
app.use(limiter);

// Middlewares
app.use(cors());
app.use(bodyParser.json());
app.use(helmet());
app.use(morgan('tiny'));

// Routes
app.use("/api/users", userRoutes);
app.use("/api/farmers", farmerInfoRoutes);
app.use("/api/whatsapp", whatsappRoutes); 
// app.use('/api/email', emailRoutes);
// app.use('/api/auth', authRoutes);
app.use('/api/mail', mailRoutes);
app.use('/api', googleUserRoutes);

// Server start
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  initializeWhatsAppClient(); 
});