import React, { useState } from 'react';
import SplashScreen from './components/SplashScreen';
import CityInputModal from './components/CityInputModal';
import TSPMap from './components/TSPMap';

function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [showInputModal, setShowInputModal] = useState(false);
  const [cities, setCities] = useState([]);
  const [sourceCity, setSourceCity] = useState('');
  const [isSetupComplete, setIsSetupComplete] = useState(false);

  const handleSplashComplete = () => {
    setShowSplash(false);
    setShowInputModal(true);
  };

  const handleCitiesSubmit = (cityData) => {
    setCities(cityData.cities);
    setSourceCity(cityData.sourceCity);
    setShowInputModal(false);
    setIsSetupComplete(true);
  };

  const handleReset = () => {
    setCities([]);
    setSourceCity('');
    setIsSetupComplete(false);
    setShowInputModal(true);
  };

  if (showSplash) {
    return <SplashScreen onComplete={handleSplashComplete} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-800">
      {showInputModal && (
        <CityInputModal
          onSubmit={handleCitiesSubmit}
          onClose={() => setShowInputModal(false)}
        />
      )}
      
      {isSetupComplete && (
        <TSPMap 
          citiesFromModal={cities}
          sourceCityFromModal={sourceCity}
        />
      )}
    </div>
  );
}

export default App;