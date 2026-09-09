const axios = require('axios');

async function testSOS() {
    try {
        console.log("Sending SOS to Render...");
        const res = await axios.post("https://tripguard-backend-ss6y.onrender.com/api/sos", {
            contacts: [{ email: "abdulhaque4171@gmail.com", phone: "+919876543210", name: "Abdul Test" }],
            latitude: 28.7,
            longitude: 77.1,
            address: "Test Location",
            incidentEvidence: ["https://example.com/test.jpg"]
        });
        console.log("Response:", res.status, res.data);
    } catch (e) {
        console.error("Error:", e.response ? e.response.data : e.message);
    }
}
testSOS();
