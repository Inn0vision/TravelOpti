import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix for default markers in react-leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const TSPMap = ({ citiesFromModal, sourceCityFromModal }) => {
  const [cities, setCities] = useState([]);
  const [sourceCity, setSourceCity] = useState('');
  const [algorithms, setAlgorithms] = useState({});
  const [selectedAlgorithm, setSelectedAlgorithm] = useState('brute-force');
  const [selectedMetric, setSelectedMetric] = useState('distance');
  const [loading, setLoading] = useState(true);
  const [setupComplete, setSetupComplete] = useState(false);

  useEffect(() => {
    if (citiesFromModal && sourceCityFromModal) {
      setupCitiesAndFetchData();
    } else {
      fetchData();
    }
  }, [citiesFromModal, sourceCityFromModal]);

  const setupCitiesAndFetchData = async () => {
    try {
      setLoading(true);
      
      // First, setup cities on the backend
      const setupResponse = await fetch('http://localhost:5001/api/cities/setup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          cities: citiesFromModal,
          sourceCity: sourceCityFromModal
        })
      });

      if (!setupResponse.ok) {
        throw new Error('Failed to setup cities');
      }

      const setupResult = await setupResponse.json();
      console.log('Cities setup result:', setupResult);

      // Then fetch the updated data
      await fetchData();
      setSetupComplete(true);
    } catch (error) {
      console.error('Error setting up cities:', error);
      setLoading(false);
    }
  };

  const fetchData = async () => {
    try {
      // Fetch cities
      const citiesResponse = await fetch('http://localhost:5001/api/cities');
      const citiesData = await citiesResponse.json();
      setCities(citiesData.cities);
      setSourceCity(citiesData.source_city);

      // Fetch algorithm results
      const algorithmsResponse = await fetch('http://localhost:5001/api/algorithms');
      const algorithmsData = await algorithmsResponse.json();
      setAlgorithms(algorithmsData);
      
      setLoading(false);
    } catch (error) {
      console.error('Error fetching data:', error);
      setLoading(false);
    }
  };

  if (loading) {
    const message = citiesFromModal && !setupComplete 
      ? 'Setting up your cities and calculating routes...' 
      : 'Loading map data...';
    return <div className="flex justify-center items-center h-64">{message}</div>;
  }

  if (cities.length === 0) {
    return <div className="flex justify-center items-center h-64">No city data available</div>;
  }

  // Calculate map center from cities
  const center = cities.reduce(
    (acc, city) => [acc[0] + city.lat / cities.length, acc[1] + city.lng / cities.length],
    [0, 0]
  );

  // Get the current path based on selected algorithm and metric
  const getCurrentPath = () => {
    const algorithm = algorithms[selectedAlgorithm];
    if (!algorithm) return [];
    
    if (selectedMetric === 'distance') {
      return algorithm.best_path_by_distance?.path_with_coords || [];
    } else {
      return algorithm.best_path_by_time?.path_with_coords || [];
    }
  };

  const getCurrentDistance = () => {
    const algorithm = algorithms[selectedAlgorithm];
    if (!algorithm) return 0;
    
    if (selectedMetric === 'distance') {
      return algorithm.best_path_by_distance?.distance || 0;
    } else {
      return algorithm.best_path_by_time?.time || 0;
    }
  };

  const currentPath = getCurrentPath();
  const currentDistance = getCurrentDistance();

  // Create polyline coordinates from path - this should update when algorithm/metric changes
  const polylinePositions = currentPath.length > 0 ? currentPath.map(city => [city.lat, city.lng]) : [];

  // Different colors for different algorithms
  const getPathColor = () => {
    switch(selectedAlgorithm) {
      case 'brute-force': return '#FF0000'; // Red
      case 'greedy': return '#00FF00'; // Green  
      case 'dynamic-programming': return '#0000FF'; // Blue
      default: return '#FF0000';
    }
  };

  console.log('Current Algorithm:', selectedAlgorithm);
  console.log('Current Metric:', selectedMetric);
  console.log('Current Path:', currentPath);
  console.log('Polyline Positions:', polylinePositions);

  return (
    <div className="w-full h-screen flex flex-col">
      {/* Controls */}
      <div className="bg-white p-4 shadow-md z-10">
        <div className="flex flex-wrap gap-4 items-center">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Algorithm:</label>
            <select 
              value={selectedAlgorithm} 
              onChange={(e) => setSelectedAlgorithm(e.target.value)}
              className="border border-gray-300 rounded px-3 py-1"
            >
              <option value="brute-force">Brute Force</option>
              <option value="greedy">Greedy</option>
              <option value="dynamic-programming">Dynamic Programming</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Optimize for:</label>
            <select 
              value={selectedMetric} 
              onChange={(e) => setSelectedMetric(e.target.value)}
              className="border border-gray-300 rounded px-3 py-1"
            >
              <option value="distance">Distance</option>
              <option value="time">Time</option>
            </select>
          </div>
          
          <div className="ml-auto">
            <div className="text-lg font-semibold text-blue-600">
              {selectedMetric === 'distance' ? `${currentDistance} km` : `${currentDistance} hours`}
            </div>
            <div className="text-sm text-gray-600">
              Minimum {selectedMetric} via {selectedAlgorithm.replace('-', ' ')}
            </div>
            <div className="text-xs text-gray-500">
              Path: {currentPath.map(city => city.name).join(' → ')}
            </div>
          </div>
        </div>
      </div>

      {/* Map */}
      <div className="flex-1">
        <MapContainer
          center={center}
          zoom={6}
          style={{ height: '100%', width: '100%' }}
          key={`${selectedAlgorithm}-${selectedMetric}`} // Force re-render when algorithm/metric changes
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />
          
          {/* City markers */}
          {cities.map((city, index) => (
            <Marker key={index} position={[city.lat, city.lng]}>
              <Popup>
                <div>
                  <strong>{city.name}</strong>
                  {city.name === sourceCity && <div className="text-green-600 text-sm">Starting City</div>}
                </div>
              </Popup>
            </Marker>
          ))}
          
          {/* Path polyline */}
          {polylinePositions.length > 1 && (
            <Polyline 
              key={`path-${selectedAlgorithm}-${selectedMetric}-${polylinePositions.length}`}
              positions={polylinePositions} 
              color={getPathColor()}
              weight={4}
              opacity={0.8}
              dashArray="5, 10"
            />
          )}
        </MapContainer>
      </div>
    </div>
  );
};

export default TSPMap;