const nodemailer = require('nodemailer');

const { EMAIL_USER, EMAIL_PASS, EMAIL_TEST_TO } = process.env;

if (!EMAIL_USER || !EMAIL_PASS) {
    console.error("Set EMAIL_USER and EMAIL_PASS before running the mail test.");
    process.exitCode = 1;
} else {
    const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: { user: EMAIL_USER, pass: EMAIL_PASS }
    });

    transporter.sendMail({
        from: `"TripGuard Test" <${EMAIL_USER}>`,
        to: EMAIL_TEST_TO || EMAIL_USER,
        subject: "SMTP Connection Test",
        text: "This is to verify the configured SMTP connection."
    }).then(info => {
        console.log("SMTP test email sent. Message ID:", info.messageId);
    }).catch(err => {
        console.error("SMTP test email failed:", err.message);
        process.exitCode = 1;
    });
}
