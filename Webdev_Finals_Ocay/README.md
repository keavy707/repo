
# mindsweep.

A lightweight, brainrot-free social media application.


## Overview

mindsweep. is a fictional social media startup that eliminates “brainrot” content by reducing it to smithereens. This project is a multi-page static web app built entirely with HTML, CSS, and Vanilla JavaScript (no frameworks, no backend).

It simulates the experience of a real social media app — with login, signup, profile, and main feed — all handled in the browser using localStorage.
## Features

**Login & Signup System**
-   Simulated user authentication using localStorage
-   Validation for duplicate accounts and missing fields

**Feed Page**
-   Users can post text-based updates
-   Built-in “Brainrot Detector” that rejects posts containing banned words (sigma, rizz, skibidi, fanum, goofy, brainrot)
-   Like and delete functionality per post


**Profile Page**
-   View and edit display name and bio
-   See all posts made by the current user
-   Option to delete account (and all posts)

**Session Management**
-   Simulated session storage (SESSION_KEY) keeps users logged in
-   Redirects users who are not authenticated

**Responsive UI & Design**
-   Dark, modern, minimalist aesthetic
-   Adaptive grid layout that becomes single-column on mobile

**Brainrot Detector**
-   When a post includes certain forbidden words like “sigma”, “rizz”, “skibidi”, etc., the app:
-   Triggers the .atomize animation
-   Clears the text field
-   Displays an alert: “🚫 Brainrot detected! Post reduced to atoms.”
## Files

`auth.js`
-   Handles all authentication-related tasks:
-   signup() / login() / logout()
-   requireAuth() → redirects to login if user is unauthenticated
-   Uses localStorage to simulate a backend
-   deleteAccount() removes user and their posts


`main.js`

-   Controls the feed page:
-   Renders all posts dynamically
-   Lets users like/unlike or delete their own posts
-   Implements the Brainrot Detector that atomizes forbidden content with animation and sound

`utils.js`

Helper functions:
-   escapeHtml() → prevents HTML injection
-   avatarHTML(name, size) → generates user initials in colored circles
-   timeAgo() → displays post timestamps in “5m”, “2h”, “3d” format

`style.css`
-   Defines a dark, minimal design:
-   Gradient backgrounds, glass-like cards
-   Rounded corners, soft shadows
-   @keyframes atomize handles the post explosion animation

