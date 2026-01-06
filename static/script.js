document.addEventListener('DOMContentLoaded', () => {
    let allMovies = [];
    let selectedMovies = [];
    const searchInput = document.getElementById('movieSearch');
    const resultsDropdown = document.getElementById('searchResults');
    const selectedList = document.getElementById('selectedList');
    const recommendBtn = document.getElementById('recommendBtn');
    const countSpan = document.getElementById('count');
    const resultSection = document.getElementById('resultSection');
    const recommendationsGrid = document.getElementById('recommendationsGrid');
    const resultReason = document.getElementById('resultReason');

    // Load all movies on start
    fetch('/api/movies')
        .then(res => res.json())
        .then(data => {
            allMovies = data;
        });

    // Search filter
    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        resultsDropdown.innerHTML = '';
        
        if (query.length < 2) return;

        const filtered = allMovies.filter(m => m.movie_title.toLowerCase().includes(query))
            .slice(0, 10); // Limit display

        filtered.forEach(movie => {
            const div = document.createElement('div');
            div.className = 'result-item';
            div.textContent = movie.movie_title;
            div.onclick = () => addMovie(movie);
            resultsDropdown.appendChild(div);
        });
    });

    // Close dropdown on click outside
    document.addEventListener('click', (e) => {
        if (!searchInput.contains(e.target) && !resultsDropdown.contains(e.target)) {
            resultsDropdown.innerHTML = '';
        }
    });

    function addMovie(movie) {
        if (selectedMovies.find(m => m.movie_id === movie.movie_id)) return;
        
        selectedMovies.push(movie);
        updateUI();
        searchInput.value = '';
        resultsDropdown.innerHTML = '';
    }

    function removeMovie(id) {
        selectedMovies = selectedMovies.filter(m => m.movie_id !== id);
        updateUI();
    }

    function updateUI() {
        selectedList.innerHTML = '';
        countSpan.textContent = selectedMovies.length;

        selectedMovies.forEach(movie => {
            const tag = document.createElement('div');
            tag.className = 'movie-tag';
            tag.innerHTML = `
                ${movie.movie_title}
                <span class="remove-tag" onclick="removeMovie(${movie.movie_id})">×</span>
            `;
            // Bind onclick to function in global scope or closure issue?
            // Cleanest is addeventlistener but innerHTML is specific here
            tag.querySelector('.remove-tag').onclick = () => removeMovie(movie.movie_id);
            selectedList.appendChild(tag);
        });
    }

    recommendBtn.addEventListener('click', () => {
        const ids = selectedMovies.map(m => m.movie_id);
        
        // Visual feedback
        recommendBtn.textContent = "Processing...";
        
        fetch('/api/recommend', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ movie_ids: ids })
        })
        .then(res => res.json())
        .then(data => {
            displayResults(data.recommendations, data.reason);
            recommendBtn.textContent = "Show Recommendations";
        })
        .catch(err => {
            console.error(err);
            recommendBtn.textContent = "Error";
        });
    });

    function displayResults(movies, reason) {
        resultSection.classList.remove('hidden');
        resultReason.textContent = reason || "Recommendations";
        recommendationsGrid.innerHTML = '';

        movies.forEach(movie => {
            const card = document.createElement('div');
            card.className = 'movie-card';
            // Placeholder image since we don't have real posters easily mapping to this old dataset
            card.innerHTML = `
                <div style="height:150px; background:#444; display:flex; align-items:center; justify-content:center; margin-bottom:10px; border-radius:4px;">
                    <span style="font-size:2rem;">🎬</span>
                </div>
                <div class="movie-title">${movie.title}</div>
            `;
            recommendationsGrid.appendChild(card);
        });
        
        // Scroll to results
        resultSection.scrollIntoView({ behavior: 'smooth' });
    }
});
