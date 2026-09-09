require('dotenv').config();
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

transporter.sendMail({
    from: `"TripGuard Test" <${process.env.EMAIL_USER}>`,
    to: "abdulhaque4171@gmail.com",
    subject: "Test Email from TripGuard Script",
    text: "This is a test email to verify nodemailer settings."
}).then(info => {
    console.log("Email sent successfully: ", info.response);
}).catch(err => {
    console.error("Error sending email: ", err.message);
});
