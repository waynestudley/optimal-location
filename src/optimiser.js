
// Location Optimiser - A tool to find optimal locations for new facilities
// based on population coverage and competitor locations.

// This implementation uses an algo to select locations that:
// 1. Maximize population coverage within a service area/radius
// 2. Maintain minimum distance from any competitor locations
// 3. Avoid overlapping coverage areas between selected locations/wasted opportunities
 

const fs = require('fs');
const csv = require('csv-parser');
const path = require('path');

class LocationOptimiser {

  constructor() {
    // Store population data points with their coordinates and population count
    this.population = [];
    
    // Store competitor locations with their coordinates
    this.competitors = [];
    
    // Minimum distance (in km) to maintain from any competitor location
    this.MIN_DISTANCE_KM = 3;
    
    // Approximate conversion factor from kilometers to degrees (at the equator)
    this.KM_TO_DEGREES = 1 / 111;
    
    // Service radius in kilometers - how far a single location can serve
    this.SERVICE_RADIUS_KM = 5;
  }


  // Load and parse population and competitor data from CSV files
  // This is the main data loading method that coordinates the entire process

  async loadData() {
    console.log("Loading data...");

    // First, let's examine the actual file structure - console log the first few lines for debugging
    const popSample = await this.readFirstLines("../../population.csv", 2);
    console.log("Population file sample:", popSample);

    const compSample = await this.readFirstLines("../../week1.csv", 2);
    console.log("Competitor file sample:", compSample);

    // Load population data 
    await this.loadCSV(
      path.join(__dirname, "../../population.csv"),
      (row) => {
        // The data shows that:
        // - First column is ID
        // - Second column is population 
        // - Third column is lat
        // - Fourth column is long
        try {
          const parts = Object.values(row);
          if (parts.length >= 4) {
            const pop = parseInt(parts[1], 10);
            const lat = parseFloat(parts[2]);
            const long = parseFloat(parts[3]);

            if (isNaN(lat) || isNaN(long) || isNaN(pop)) { // isNaN checks if the values are not numbers - ignore invalid rows
              return null;
            }

            return { lat, long, pop };
          }
        } catch (e) {
          console.error("Error parsing population row:", e);
        }
        return null;
      },
      this.population,
      false
    );

    
    // Load competitor data with validation
    // This code loads competitor data from a CSV file (week1.csv). For each row, it:
    // Tries to read the data: It grabs the values from the row.
    // Checks for enough data: It makes sure there are at least 3 columns.
    // Extracts coordinates: It takes the 2nd and 3rd items, trying to convert them into numbers (latitude and longitude).
    // Validates them: It checks if the conversion worked and the numbers are valid.
    // Returns an object: If everything is good, it returns a simple { lat, long } object.
    // Handles errors: If anything goes wrong, it logs the error and returns null (skipping the bad row).
    // Stores the result: Good objects are added to this.competitors.
    // Skips the header: The true argument tells the loader to skip the first row, assuming it's a header (e.g., "lat, long").
    await this.loadCSV(
      path.join(__dirname, "../../week1.csv"),
      (row) => {
        try {
          const parts = Object.values(row);
          if (parts.length >= 3) {
            const lat = parseFloat(parts[1]);
            const long = parseFloat(parts[2]);

            if (isNaN(lat) || isNaN(long)) {
              return null;
            }

            return { lat, long };
          }
        } catch (e) {
          console.error("Error parsing competitor row:", e);
        }
        return null;
      },
      this.competitors,
      true // Skip first row for competitors
    );

    console.log(
      `Loaded ${this.population.length} population points and ${this.competitors.length} competitors`
    );
  }

  /**
   * Read the first few lines of a file for debugging and validation
   * @param {string} relativePath - Path to the file relative to the script
   * @param {number} lineCount - Number of lines to read
   * @returns {Promise<Array<string>>} Array of lines from the file
   */
  async readFirstLines(relativePath, lineCount) {
    return new Promise((resolve) => {
      const lines = [];
      const filePath = path.join(__dirname, relativePath);
      const readStream = fs.createReadStream(filePath, { encoding: "utf8" });
      const rl = require("readline").createInterface({
        input: readStream,
        crlfDelay: Infinity,
      });

      rl.on("line", (line) => {
        if (lines.length < lineCount) {
          lines.push(line);
        } else {
          rl.close();
        }
      });

      rl.on("close", () => {
        resolve(lines);
      });

      rl.on("error", (error) => {
        console.error("Error reading file:", error);
        resolve([]);
      });
    });
  }

  /**
   * Load and parseCSV files with error handling and some validation
   * @param {string} filePath - Path to the CSV file
   * @param {Function} mapper - Transform raw row data into proper format
   * @param {Array} targetArray - Array to store the parsed data
   * @param {boolean} skipFirstRow - Whether to skip the first row (header info etc)
   * @returns {Promise<void>}
   */
  async loadCSV(filePath, mapper, targetArray, skipFirstRow = false) {
    return new Promise((resolve, reject) => {
      let count = 0;
      let invalidCount = 0;
      let rows = [];

      console.log(`Starting to process ${path.basename(filePath)}`);

      const processBatch = (rowsToProcess) => {
        // Process in smaller chunks to avoid flooding the cpu
        const chunkSize = 10000;
        for (let i = 0; i < rowsToProcess.length; i += chunkSize) {
          const chunk = rowsToProcess.slice(i, i + chunkSize);
          targetArray.push(...chunk);
        }
      };

      const stream = fs.createReadStream(filePath);

      stream.on("error", (err) => {
        console.error("Error reading file:", err);
        reject(err);
      });

      stream
        .pipe(csv({ headers: false, skipLines: skipFirstRow ? 1 : 0 }))
        .on("data", (row) => {
          try {
            // Debug: Log first few rows - for transparency
            if (count < 3) {
              console.log("Sample row:", JSON.stringify(row));
            }

            const item = mapper(row);
            if (!item) return;

            // Validate coordinates are within valid ranges
            if (
              item.lat !== undefined &&
              item.long !== undefined &&
              !isNaN(item.lat) &&
              !isNaN(item.long) &&
              item.lat >= -90 &&
              item.lat <= 90 &&
              item.long >= -180 &&
              item.long <= 180
            ) {
              // Convert to numbers
              item.lat = parseFloat(item.lat);
              item.long = parseFloat(item.long);

              count++;
              // Process in batches again to avoid memory issues
              if (count % 50000 === 0) {
                processBatch(rows);
                rows = [];
                console.log(`Processed ${count} items...`);
              }
              rows.push(item);
            } else {
              invalidCount++;
              if (invalidCount <= 5) {
                console.log("Skipping invalid row:", JSON.stringify(row));
              }
            }
          } catch (e) {
            invalidCount++;
            if (invalidCount <= 5) {
              console.log("Error processing row:", e.message);
              console.log("Problematic row:", JSON.stringify(row));
            }
          }
        })
        .on("end", () => {
          // Process remaining rows
          if (rows.length > 0) {
            processBatch(rows);
          }
          console.log(`Completed processing ${path.basename(filePath)}`);
          console.log(`- Loaded ${count} valid items`);
          console.log(`- Skipped ${invalidCount} invalid items`);
          if (count === 0) {
            console.log("WARNING: No valid items were loaded!");
          }
          resolve();
        })
        .on("error", (err) => {
          console.error("CSV parsing error:", err);
          reject(err);
        });
    });
  }

  /**
   * Calculate the great-circle distance between two points on Earth
   * using the Haversine formula - see below
   * @param {Object} a - First point with lat/long properties in degrees
   * @param {Object} b - Second point with lat/long properties in degrees
   * @returns {number} Distance in kilometers
   */
  distance(a, b) {
    const R = 6371; // Earth's radius in km
    
    // Convert lat and long from degrees to radians - thank you google and deepseek
    const dLat = (b.lat - a.lat) * Math.PI / 180;
    const dLon = (b.long - a.long) * Math.PI / 180;
    const lat1 = a.lat * Math.PI / 180;
    const lat2 = b.lat * Math.PI / 180;

    // Haversine formula - thank you google and deepseek
    const aTerm = Math.sin(dLat/2) * Math.sin(dLat/2) +
                 Math.sin(dLon/2) * Math.sin(dLon/2) * Math.cos(lat1) * Math.cos(lat2);
    const c = 2 * Math.atan2(Math.sqrt(aTerm), Math.sqrt(1-aTerm));
    
    return R * c; // Distance in kilometers
  }


  // Check if a given point is too close to any competitor location
  isTooCloseToCompetitor(point) {
    return this.competitors.some(comp => 
      this.distance(point, comp) < this.MIN_DISTANCE_KM
    );
  }


  // Find optimal locations 
  findOptimalLocations(count = 10) {
    console.log("\nFinding optimal locations...");
    const locations = [];
    const coveredPop = new Set();
    const serviceRadiusKm = 5;
    
    // Create a grid of population points for faster lookup
    const grid = new Map();
    const gridSize = 0.1; 
    
    // Populate the grid
    this.population.forEach((pop, idx) => {
      const gridX = Math.floor(pop.lat / gridSize);
      const gridY = Math.floor(pop.long / gridSize);
      const key = `${gridX},${gridY}`;
      
      if (!grid.has(key)) {
        grid.set(key, []);
      }
      grid.get(key).push({...pop, id: idx});
    });
    
    // Filter out areas too close to competitors
    const validAreas = this.population.filter(
      (pop) => !this.isTooCloseToCompetitor(pop)
    );
    
    console.log(`Found ${validAreas.length} valid areas after competitor filtering`);
    
    // implement 'Greedy' algorithm
    for (let i = 0; i < count && validAreas.length > 0; i++) {
      let bestLocation = null;
      let bestScore = 0;
      let bestIndex = -1;
      
      // Only consider a subset of candidates for performance
      const candidates = validAreas.length > 1000 
        ? validAreas.filter((_, idx) => idx % Math.ceil(validAreas.length / 1000) === 0)
        : validAreas;
      
      for (let j = 0; j < candidates.length; j++) {
        const loc = candidates[j];
        let score = 0;
        let currentCovered = [];
        
        // Check nearby grid cells
        const gridX = Math.floor(loc.lat / gridSize);
        const gridY = Math.floor(loc.long / gridSize);
        
        // Check grid around the point
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const key = `${gridX + dx},${gridY + dy}`;
            const cell = grid.get(key) || [];
            
            for (const pop of cell) {
              if (coveredPop.has(pop.id)) continue;
              
              if (this.distance(loc, pop) <= serviceRadiusKm) {
                score += pop.pop;
                currentCovered.push(pop.id);
              }
            }
          }
        }
        
        if (score > bestScore) {
          bestScore = score;
          bestLocation = loc;
          bestIndex = j;
        }
      }
      
      if (bestLocation && bestScore > 0) {
        // Add location to results
        locations.push({
          lat: bestLocation.lat,
          long: bestLocation.long,
          populationCovered: bestScore,
          radius: serviceRadiusKm
        });
        
        const gridX = Math.floor(bestLocation.lat / gridSize);
        const gridY = Math.floor(bestLocation.long / gridSize);
        
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const key = `${gridX + dx},${gridY + dy}`;
            const cell = grid.get(key) || [];
            
            for (const pop of cell) {
              if (this.distance(bestLocation, pop) <= serviceRadiusKm) {
                coveredPop.add(pop.id);
              }
            }
          }
        }
        
        // Remove the selected location from valid areas - avoid dupes of population counts
        validAreas.splice(validAreas.findIndex(loc => 
          loc.lat === bestLocation.lat && loc.long === bestLocation.long
        ), 1);
        
        console.log(
          `Location ${i + 1}: Lat ${bestLocation.lat.toFixed(6)}, ` +
          `Long ${bestLocation.long.toFixed(6)} - ` +
          `Population: ${bestScore.toLocaleString()}`
        );
      } else {
        break;
      }
    }
    
    const totalPopulation = locations.reduce((sum, loc) => sum + loc.populationCovered, 0);
    console.log(`\nTotal population covered: ${totalPopulation.toLocaleString()}`);
    
    // Return the locations array
    return locations;
  }
}

// Creates a new LocationOptimiser area - saves results to a JSON file to be viewed in the optimal_map.html
(async () => {
  try {
    console.time("Total execution time");
    
    // Initialize the optimiser
    const optimiser = new LocationOptimiser();
    
    // Load data from CSV files
    console.log('Loading data...');
    await optimiser.loadData();
    
    // Find optimal locations (default: 10 locations)
    console.log('\nFinding optimal locations...');
    const locations = optimiser.findOptimalLocations(10);
    
    // Prepare data for optimal_map visual
    // In Simple Terms: This is the main sequence of events: 
    // Build the machine 
    // -> Load the data 
    // -> Calculate the best locations 
    // -> Save the answer to a file 
    // -> Tell me you're done." 
    // The optimal_map.html file is a webpage that can read the optimal_locations.json file 
    // and display the results on an interactive map.
    const outputData = {
      locations: locations.map(loc => ({
        lat: loc.lat,
        long: loc.long,
        population: loc.populationCovered, 
        radius: loc.radius || 5 // Use the radius from the location object or default to 5km
      })),
      competitors: optimiser.competitors.map(comp => ({
        lat: comp.lat,
        long: comp.long
      }))
    };

    // Save results to a JSON file
    const outputPath = path.join(__dirname, 'optimal_locations.json');
    fs.writeFileSync(outputPath, JSON.stringify(outputData, null, 2));
    
    console.log(`\nResults saved to: ${outputPath}`);
    console.log('Open optimal_map.html in a web browser to view the interactive map.');
    console.timeEnd("Total execution time"); // running about 15-18 secs on my machine - not too shabby
    
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
})();
