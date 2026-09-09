require('dotenv').config();
const { sendSOS } = require('./controllers/sosController');

// Mock Express req and res
const req = {
    body: {
        tripId: "test1234",
        latitude: 28.7041,
        longitude: 77.1025,
        address: "Test Local Address, India",
        incidentEvidence: [
            "https://www.w3schools.com/html/mov_bbb.mp4", // Test real MP4 link
            "https://www.w3schools.com/html/img_girl.jpg"  // Test real JPG link
        ],
        contacts: [
            { email: "abdulhaque4171@gmail.com", phone: "+911234567890", name: "Abdul Main Inbox" }
        ]
    },
    user: { name: "Abdul Tested", _id: "64xyz" }
};

const res = {
    json: (data) => console.log("Final Response to Frontend:", data),
    status: function (code) {
        console.log("Status Code:", code);
        return this;
    }
};

console.log("🚀 Starting Local Test for Email Attachments...");
sendSOS(req, res);
