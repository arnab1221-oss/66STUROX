import express from 'express';
import multer from 'multer';
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

dotenv.config();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();

// Database setup
const db = new sqlite3.Database(path.join(__dirname, 'sturox.db'));
db.run(`CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    roll TEXT,
    section TEXT,
    address TEXT,
    pincode TEXT,
    whatsapp TEXT,
    bw_pages INTEGER,
    color_pages INTEGER,
    total_price INTEGER,
    payment_method TEXT,
    file_path TEXT,
    receipt_path TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`);

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.set('view engine', 'ejs');

// Upload setup
const upload = multer({ dest: path.join(__dirname, 'uploads') });

// Email setup
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.GMAIL_ADDRESS,
        pass: process.env.GMAIL_APP_PASSWORD
    }
});

// Routes
app.get('/', (req, res) => res.render('home'));
app.get('/print-details', (req, res) => res.render('print_details'));
app.get('/upload-files', (req, res) => res.render('upload_files'));
app.post('/upload-files', upload.single('file'), (req, res) => {
    req.sessionFile = req.file;
    res.redirect('/delivery-point');
});
app.get('/delivery-point', (req, res) => res.render('delivery_point'));
app.post('/delivery-point', (req, res) => {
    req.sessionDelivery = req.body;
    res.redirect('/order-details');
});
app.get('/order-details', (req, res) => res.render('order_details'));
app.post('/order-details', (req, res) => {
    const bw = parseInt(req.body.bw_pages || 0);
    const color = parseInt(req.body.color_pages || 0);
    const total = bw * 1 + color * 3;
    res.render('payment_details', { total_price: total, upi_id: process.env.UPI_ID });
});
app.post('/complete-order', upload.single('receipt'), (req, res) => {
    const { name, roll, section, address, pincode, whatsapp, bw_pages, color_pages, payment_method } = req.body;
    const total_price = bw_pages * 1 + color_pages * 3;

    db.run(`INSERT INTO orders (name, roll, section, address, pincode, whatsapp, bw_pages, color_pages, total_price, payment_method, file_path, receipt_path) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [name, roll, section, address, pincode, whatsapp, bw_pages, color_pages, total_price, payment_method, '', req.file ? req.file.path : '']);

    transporter.sendMail({
        from: process.env.GMAIL_ADDRESS,
        to: process.env.GMAIL_ADDRESS,
        subject: 'New STUROX Order',
        text: `Order from ${name}`
    });

    res.send('Order Completed!');
});

// Admin view
app.get('/admin', (req, res) => {
    if (req.query.key !== process.env.ADMIN_SECRET) return res.sendStatus(403);
    db.all('SELECT * FROM orders ORDER BY created_at DESC', [], (err, rows) => {
        res.json(rows);
    });
});

app.listen(process.env.PORT, () => console.log(`STUROX running on port ${process.env.PORT}`));
