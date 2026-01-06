from flask import Flask, jsonify, request, render_template
import pandas as pd
import numpy as np

app = Flask(__name__)

# Load Data
# movies_100k.csv is pipe-separated, likely has encoding issues, try 'latin-1'
movies_df = pd.read_csv('movies_100k.csv', sep='|', encoding='latin-1', usecols=['movie_id', 'movie_title'])
ratings_df = pd.read_csv('ratings_100k.csv') # comma-separated

# Precompute for "Top Rated" (No selection)
# Calculate mean rating and count
movie_stats = ratings_df.groupby('movieId').agg({'rating': ['mean', 'count']})
movie_stats.columns = ['mean_rating', 'rating_count']
# Filter for significant number of ratings to avoid 1-vote wonders
popular_movies = movie_stats[movie_stats['rating_count'] >= 50].sort_values('mean_rating', ascending=False)
top_rated_ids = popular_movies.head(5).index.tolist()

# Precompute Item-Item Similarity Matrix (Simplified for performance)
# Create User-Item Matrix
user_movie_matrix = ratings_df.pivot_table(index='userId', columns='movieId', values='rating')
# Fill NaN with 0 (or use Pearson correlation which handles NaNs, but 0-fill is faster for cosine logic similarity)
# For this scale (100k ratings), correlation method in pandas is doable but can be slow on startup.
# We will compute correlation matrix on startup.
item_similarity_df = user_movie_matrix.corr(method='pearson')

def get_movie_details(movie_ids):
    """Helper to fetch movie details by ID"""
    result = []
    for mid in movie_ids:
        movie = movies_df[movies_df['movie_id'] == mid]
        if not movie.empty:
            result.append({
                'id': int(mid),
                'title': movie.iloc[0]['movie_title']
            })
    return result

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/movies', methods=['GET'])
def get_movies():
    """Return list of movies for search"""
    # Return all movies or filter by query if optimized, but for 1600 items, sending all is fine for client-side search or limiting
    query = request.args.get('query', '').lower()
    if query:
        filtered = movies_df[movies_df['movie_title'].str.lower().str.contains(query)]
        return jsonify(filtered.to_dict(orient='records'))
    return jsonify(movies_df.to_dict(orient='records'))

@app.route('/api/recommend', methods=['POST'])
def recommend():
    data = request.json
    selected_ids = data.get('movie_ids', [])
    
    recommended_ids = []
    
    if not selected_ids:
        # Case: No movies selected -> Return Top Rated
        recommended_ids = top_rated_ids
        reason = "Global Top Rated (Weighted)"
    else:
        # Case: User selected movies -> Item-based Collaborative Filtering
        # Sum similarity scores of selected movies
        similar_scores = pd.Series(dtype=float)
        
        for mid in selected_ids:
            if mid in item_similarity_df.columns:
                # Get similarity of this movie to all others
                sims = item_similarity_df[mid].dropna()
                # Scale by user's potential rating? simplified: just sum similarities
                similar_scores = similar_scores.add(sims, fill_value=0)
        
        # Remove already selected movies
        similar_scores = similar_scores.drop(selected_ids, errors='ignore')
        
        # Sort desc
        recommended_ids = similar_scores.sort_values(ascending=False).head(5).index.tolist()
        reason = "Based on your favorites"

    recommendations = get_movie_details(recommended_ids)
    return jsonify({
        'recommendations': recommendations,
        'reason': reason
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)
