const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: "abdulhaquecg@gmail.com",
        pass: "vpghsnnumyiefyzy"
    }
});

transporter.sendMail({
    from: `"TripGuard Test" <abdulhaquecg@gmail.com>`,
    to: "abdulmotivation234@gmail.com",
    subject: "SMTP Connection Test",
    text: "This is to verify if Google blocked the App Password."
}).then(info => {
    console.log("SUCCESS! Email sent. ID: ", info.messageId);
}).catch(err => {
    console.error("FAILED! Google Error: ", err.message);
});
