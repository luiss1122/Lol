# LoL Coach

A League of Legends coaching application built with React, Vite, and Express.

## Features

- Analyze player performance using Riot Games API.
- View match history, KDA, CS, and more.
- Dynamic backend server to handle API requests.

## Prerequisites

- Node.js installed.
- A Riot Games API Key (get one at [developer.riotgames.com](https://developer.riotgames.com/)).

## Installation

1. Clone the repository.
2. Install dependencies:

```bash
npm install
```

## Running the Project

You need to run both the backend server and the frontend client.

### 1. Start the Backend Server

This server handles requests to the Riot API.

```bash
node server.js
```

The server will start on `http://localhost:3000`.

### 2. Start the Frontend

Open a new terminal and run:

```bash
npm run dev
```

The application will be available at `http://localhost:5173`.

## Environment Variables

This project requires a Riot API Key, which is passed from the frontend client headers in this implementation. Ensure you have a valid key when using the application.

## Tech Stack

- **Frontend:** React, Vite, TailwindCSS
- **Backend:** Express.js
- **API:** Riot Games API
