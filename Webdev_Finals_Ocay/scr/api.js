// scr/api.js
const API_BASE_URL = 'http://localhost:8000'; // Make sure this matches your FastAPI server port

const api = (function() {
    const SESSION_KEY = 'mindsweep_session_v1';
    
    function getCurrentUserEmail() {
        return localStorage.getItem(SESSION_KEY);
    }

    function logout() {
        localStorage.removeItem(SESSION_KEY);
    }
    
    // Helper function for auth headers (used in post CRUD)
    function getAuthHeaders() {
        const email = getCurrentUserEmail();
        if (!email) throw new Error("User not logged in.");
        // We pass the email in a custom header 'X-User-Email' for the backend to authenticate
        return { 'X-User-Email': email }; 
    }
    
    // --- Auth/User Endpoints ---

    async function signup({ name, email, password }) {
        try {
            const response = await axios.post(`${API_BASE_URL}/signup`, { name, email, password });
            localStorage.setItem(SESSION_KEY, email);
            return { ok: true, user: response.data };
        } catch (error) {
            return { ok: false, error: error.response?.data?.detail || "Signup failed." };
        }
    }

    async function login(email, password) {
        try {
            const response = await axios.post(`${API_BASE_URL}/login`, { email, password });
            localStorage.setItem(SESSION_KEY, email);
            return { ok: true, user: response.data };
        } catch (error) {
            return { ok: false, error: error.response?.data?.detail || "Login failed." };
        }
    }

    async function getCurrentUser() {
        const email = getCurrentUserEmail();
        if (!email) return null;
        try {
            const response = await axios.get(`${API_BASE_URL}/user/${email}`);
            return response.data;
        } catch (error) {
            logout();
            return null;
        }
    }
    
    async function updateProfile({ name, bio }) {
        const email = getCurrentUserEmail();
        if (!email) return { ok: false, error: "Not logged in." };
        try {
            await axios.put(
                `${API_BASE_URL}/user/${email}`, 
                { name, bio },
                { headers: getAuthHeaders() } // <--- ADDED THE REQUIRED AUTH HEADERS
            );
            return { ok: true };
        } catch (error) {
            return { ok: false, error: error.response?.data?.detail || "Update failed." };
        }
    }

    async function deleteAccount() {
        const email = getCurrentUserEmail();
        if (!email) return { ok: false, error: "Not logged in." };
        try {
            await axios.delete(`${API_BASE_URL}/user/${email}/account`, {
                headers: getAuthHeaders()
            });
            logout(); // Clear local session after successful deletion
            return { ok: true };
        } catch (error) {
            return { ok: false, error: error.response?.data?.detail || "Account deletion failed." };
        }
    }

    // --- Post Endpoints ---

    async function createPost(content) {
        try {
            const response = await axios.post(`${API_BASE_URL}/posts`, { content }, {
                headers: getAuthHeaders() 
            });
            return { ok: true, post: response.data };
        } catch (error) {
            return { ok: false, error: error.response?.data?.detail || "Post failed." };
        }
    }

    async function getFeed() {
        const email = getCurrentUserEmail() || 'guest';
        try {
            // Passing user email to the feed endpoint so the backend knows which posts are liked by them
            const response = await axios.get(`${API_BASE_URL}/feed/${email}`); 
            return response.data;
        } catch (error) {
            console.error("Failed to fetch feed:", error);
            return [];
        }
    }

    async function likePost(postId) {
        try {
            await axios.post(`${API_BASE_URL}/posts/${postId}/like`, {}, {
                headers: getAuthHeaders()
            });
            return { ok: true };
        } catch (error) {
            return { ok: false, error: error.response?.data?.detail || "Liking post failed." };
        }
    }

    async function unlikePost(postId) {
        try {
            await axios.delete(`${API_BASE_URL}/posts/${postId}/like`, {
                headers: getAuthHeaders()
            });
            return { ok: true };
        } catch (error) {
            return { ok: false, error: error.response?.data?.detail || "Unliking post failed." };
        }
    }
    
    async function deletePost(postId) {
        try {
            await axios.delete(`${API_BASE_URL}/posts/${postId}`, {
                headers: getAuthHeaders()
            });
            return { ok: true };
        } catch (error) {
            return { ok: false, error: error.response?.data?.detail || "Deleting post failed." };
        }
    }

    return {
        signup, login, logout, getCurrentUser, updateProfile, deleteAccount,
        createPost, getFeed, likePost, unlikePost, deletePost
    };
})();