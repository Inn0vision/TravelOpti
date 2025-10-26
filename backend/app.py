from flask import Flask, jsonify, request
from flask_cors import CORS
import json
import time
from create_matrices import fetch_lat_long, get_distance_duration_matrix
from algorithms import brute_force_tsp, greedy_tsp, dp_tsp

app = Flask(__name__)
CORS(app)

cities_data = {}
distance_matrix = None
duration_matrix = None
source_city = None

def initialize_data_from_json():
    global cities_data, distance_matrix, duration_matrix, source_city
    
    with open('dummy.json') as f:
        data = json.load(f)
        city_names = data['cities']
        source_city = data['start']
    
    return initialize_data_from_cities(city_names, source_city)

def initialize_data_from_cities(city_names, start_city):
    global cities_data, distance_matrix, duration_matrix, source_city
    
    cities_data.clear()
    source_city = start_city
    
    print(f"Fetching latitude and longitude of cities: {city_names}")
    for city in city_names:
        lat, long = fetch_lat_long(city)
        if lat is None or long is None:
            print(f"Could not fetch coordinates for {city}.")
            return False
        cities_data[city] = (lat, long)
        time.sleep(1)
    
    print("Generating distance and duration matrices...")
    distance_matrix, duration_matrix = get_distance_duration_matrix(cities_data)
    return True

@app.route('/api/cities', methods=['GET'])
def get_cities():
    cities_list = []
    for city, coords in cities_data.items():
        cities_list.append({
            'name': city,
            'lat': coords[0],
            'lng': coords[1]
        })
    
    return jsonify({
        'cities': cities_list,
        'source_city': source_city
    })

@app.route('/api/cities/setup', methods=['POST'])
def setup_cities():
    try:
        data = request.get_json()
        city_names = data.get('cities', [])
        start_city = data.get('sourceCity', '')
        
        if not city_names or not start_city:
            return jsonify({'error': 'Cities and source city are required'}), 400
        
        if start_city not in city_names:
            return jsonify({'error': 'Source city must be in the cities list'}), 400
        
        print(f"Setting up cities: {city_names}, start: {start_city}")
        success = initialize_data_from_cities(city_names, start_city)
        
        if success:
            return jsonify({'status': 'success', 'message': 'Cities setup completed'})
        else:
            return jsonify({'error': 'Failed to fetch coordinates for some cities'}), 500
            
    except Exception as e:
        print(f"Error in setup_cities: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/algorithms/<algorithm_name>', methods=['GET'])
def get_algorithm_result(algorithm_name):
    result = None
    
    if algorithm_name == 'brute-force':
        result = brute_force_tsp(distance_matrix, duration_matrix, cities_data, source_city)
    elif algorithm_name == 'greedy':
        result = greedy_tsp(distance_matrix, duration_matrix, cities_data, source_city)
    elif algorithm_name == 'dynamic-programming':
        result = dp_tsp(distance_matrix, duration_matrix, cities_data, source_city)
    else:
        return jsonify({'error': 'Invalid algorithm name'}), 400
    
    if result is None:
        return jsonify({'error': 'Algorithm processing failed'}), 500
    
    def add_coordinates_to_path(path):
        return [{'name': city, 'lat': cities_data[city][0], 'lng': cities_data[city][1]} for city in path]
    
    result['best_path_by_distance']['path_with_coords'] = add_coordinates_to_path(result['best_path_by_distance']['path'])
    result['best_path_by_time']['path_with_coords'] = add_coordinates_to_path(result['best_path_by_time']['path'])
    
    return jsonify(result)

@app.route('/api/algorithms', methods=['GET'])
def get_all_algorithms():
    algorithms = ['brute-force', 'greedy', 'dynamic-programming']
    results = {}
    
    for algo in algorithms:
        result = None
        
        if algo == 'brute-force':
            result = brute_force_tsp(distance_matrix, duration_matrix, cities_data, source_city)
        elif algo == 'greedy':
            result = greedy_tsp(distance_matrix, duration_matrix, cities_data, source_city)
        elif algo == 'dynamic-programming':
            result = dp_tsp(distance_matrix, duration_matrix, cities_data, source_city)
        
        if result is None:
            continue
            
        def add_coordinates_to_path(path):
            return [{'name': city, 'lat': cities_data[city][0], 'lng': cities_data[city][1]} for city in path]
        
        result['best_path_by_distance']['path_with_coords'] = add_coordinates_to_path(result['best_path_by_distance']['path'])
        result['best_path_by_time']['path_with_coords'] = add_coordinates_to_path(result['best_path_by_time']['path'])
        
        results[algo] = result
    
    return jsonify(results)

if __name__ == '__main__':
    if initialize_data_from_json():
        print("Data initialized successfully. Starting server...")
        app.run(debug=True, host='0.0.0.0', port=5001)
    else:
        print("Failed to initialize data.")