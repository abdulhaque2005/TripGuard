# TripGaurd Project

## Introduction
TripGaurd is a comprehensive safety and emergency response application designed primarily for travelers, solo adventurers, and individuals who want peace of mind during their journeys. The application allows users to create trips, add trusted persons, and trigger an SOS alert in case of emergencies, which instantly notifies their chosen contacts with their live location and incident details.

## Problem Statement
While traveling alone or in unfamiliar locations, personal safety is a significant concern. In emergency situations, victims often do not have the time or ability to manually share their location, describe the problem, and reach out to multiple emergency contacts. 
Current solutions are either too complicated or do not consolidate trip details, live tracking, and emergency alerts into a single, intuitive platform. There is a need for a seamless, fast, and automated way to alert loved ones and authorities when someone feels unsafe or faces an emergency during a trip.

## Solution
TripGaurd solves this problem by providing a centralized platform where users can:
- Pre-plan trips and assign specific emergency contacts (trusted persons) for each trip.
- Instantly trigger an SOS alert with a single tap in case of danger.
- Automatically capture and attach incident evidence (such as photos or videos).
- Instantly send SMS alerts containing live GPS coordinates (Google Maps link) to trusted contacts using Twilio integration.

## Target Audience
- Solo Travelers: Individuals exploring new places alone who want a reliable safety net.
- Commuters: People traveling late at night or through unsafe neighborhoods.
- Adventure Enthusiasts: Hikers, campers, and backpackers who go to remote areas.
- Students and Working Professionals: Individuals who commute daily and want to ensure their family knows their whereabouts in emergencies.

## Key Features
- User Authentication: Secure login and registration.
- Trip Management: Create, edit, and view trips. Assign trusted contacts for specific journeys.
- SOS Emergency Alert: One-tap button to dispatch SMS alerts to emergency contacts with real-time location.
- Live Location Tracking: Fetches device coordinates to ensure accurate location sharing.
- Evidence Capture: Camera integration to record real-time incidents.
- Contact Management: Add and manage trusted emergency contacts easily.

## Tech Stack
- Frontend: React Native, Expo
- Backend: Node.js, Express.js
- Database: MongoDB
- SMS Service: Twilio API
