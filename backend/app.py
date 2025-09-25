from flask import Flask, request, jsonify
from flask_cors import CORS
from transformers import pipeline
import requests
from bs4 import BeautifulSoup
import logging

app = Flask(__name__)
CORS(app)

# Configure logging
logging.basicConfig(level=logging.INFO)

# Load the model
MODEL = "jy46604790/Fake-News-Bert-Detect"
clf = None
try:
    clf = pipeline("text-classification", model=MODEL, tokenizer=MODEL)
    logging.info("Model loaded successfully.")
except Exception as e:
    logging.error(f"Error loading model: {e}")

@app.route('/')
def index():
    return jsonify({'message': 'Backend server is running.'})

@app.route('/analyze', methods=['POST'])
def analyze():
    if clf is None:
        return jsonify({'error': 'Model not loaded. Please check backend logs.'}), 500
    data = request.get_json()
    text = data.get('text', '')
    logging.info(f"Received text for analysis: {text}")

    if not text:
        return jsonify({'error': 'No text provided'}), 400

    # The model expects text under 500 words. We should truncate it.
    truncated_text = " ".join(text.split()[:500])

    result = clf(truncated_text)
    logging.info(f"Model result: {result}")
    
    label = result[0]['label']
    score = result[0]['score']

    credibility = "Real" if label == "LABEL_1" else "Fake"

    summary = "This is a placeholder summary."

    return jsonify({
        'credibility': credibility,
        'score': score,
        'summary': summary
    })

@app.route('/fetch-url', methods=['POST'])
def fetch_url():
    data = request.get_json()
    url = data.get('url')

    if not url:
        return jsonify({'error': 'No URL provided'}), 400

    try:
        headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/58.0.3029.110 Safari/537.3'}
        page = requests.get(url, headers=headers, timeout=10)
        page.raise_for_status() # Raise an exception for bad status codes
        
        soup = BeautifulSoup(page.content, 'html.parser')
        
        # Find all paragraph texts and join them
        paragraphs = soup.find_all('p')
        article_text = '\n'.join([p.get_text() for p in paragraphs])

        return jsonify({'text': article_text})

    except requests.exceptions.RequestException as e:
        return jsonify({'error': f"Failed to fetch URL: {e}"}), 500
    except Exception as e:
        return jsonify({'error': f"An error occurred: {e}"}), 500

if __name__ == '__main__':
    app.run(debug=True)
