require('dotenv').config();
const twilio = require('twilio');
const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const client = twilio(accountSid, authToken);

async function testTwilio() {
    try {
        const account = await client.api.accounts(accountSid).fetch();
        console.log(`✅ Twilio Credentials are VALID! Account Status: ${account.status}, Name: ${account.friendlyName}`);
    } catch (error) {
        console.error("❌ Twilio Error:", error.message);
    }
}
testTwilio();
