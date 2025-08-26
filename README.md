# Location Optimiszer

This project is a tool to find optimal locations for new facilities based on population coverage and competitor locations. It consists of a backend script to process data and a frontend HTML file to visualize the results on a map.

## Prerequisites

Before you begin, ensure you have the following installed:

- [Node.js](https://nodejs.org/) (version 12 or higher)
- [npm](https://www.npmjs.com/) (Node package manager)

## Getting Started

### 1. Install Dependencies

Navigate to the project directory and install the required packages:

```bash
npm install
```

### 2. Prepare Data Files

Ensure you have the following CSV files in the correct directory:

- `population.csv`
- `week1.csv`

Place these files in the root directory.

### 3. Run the Optimiser

run the `optimiser.js` script to load the data and find optimal locations:

```bash
node src/optimiser.js
```

This will generate/overwrite a JSON file named `optimal_locations.json` in the `src` directory. This logs debugging info to keep track of progress. The actual optimised areas do take some heavy toll on the CPU, so it's recommended to run this on a powerful machine (scaling this out to 500 odd locations would take a while- I'll need to think about this).

### 4. Start the Server

Run the `server.js` file to start a local server:

```bash
node server.js
```

The server will run on `http://localhost:3000/` and serve the `optimal_map.html` file. I've used this server.js to avoid CORS isues loading the JSON data.

### 5. View the Map

Open your web browser and navigate to `http://localhost:3000/` to view the interactive map displaying the optimal locations and competitors. This map uses the Leaflet CDN for the interactive map (for speed). I've used a default catchment area of a 5kms radius for the optimal area.

## Troubleshooting

- If you encounter any issues, check the console for error messages.
- Ensure that the CSV files are correctly formatted and located in the root directory.

## NB

The tool tips for the optimal areas fail to work once you've zoomed in to a certain level. This is because the tool tips are not scaled to the zoom level. I'll need to think about this. Also - the population numbers on those tooltips seem way inflated - again something to look at but I was mindful of time and getting this back.