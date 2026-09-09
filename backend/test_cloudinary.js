const fs = require('fs');
const FormData = require('form-data');
const axios = require('axios');

async function testUpload() {
    try {
        console.log("Creating dummy file...");
        fs.writeFileSync('test.jpg', 'dummy content for image');

        const form = new FormData();
        form.append('media', fs.createReadStream('test.jpg'));

        console.log("Uploading to Cloudinary via Local Server...");
        const response = await axios.post('http://localhost:5000/api/incidents/upload', form, {
            headers: form.getHeaders()
        });

        console.log("Success! Server returned:", response.data);
    } catch (err) {
        console.error("Test Failed!", err.response ? err.response.data : err.message);
    }
}
testUpload();
