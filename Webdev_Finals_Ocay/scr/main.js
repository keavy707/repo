(async function() { // 1. IMPORTANT: Wrap the main module in an async function

    // If not on feed page, these functions are still usable
    const feedContainer = document.getElementById('feedContainer');
    const postInput = document.getElementById('postInput');
    const postBtn = document.getElementById('postBtn');
    const logoutBtn = document.getElementById('logoutBtn');

    // 2. PROTECT FEED: Replacing auth.requireAuth with async api.getCurrentUser()
    let user;
    try {
        user = await api.getCurrentUser();
        if (!user) {
            location.href = 'pages/login.html';
            throw new Error('Redirecting to login');
        }
    } catch (e) {
      // redirecting or error during fetch
      return;
    }

    // ===============================================
    // START ROBUST MODAL LOGIC 
    // ===============================================
    
        let postIdToDelete = null;
    
    // Check if the DOM elements for the modal exist before continuing
        const deleteConfirmModal = document.getElementById('deleteConfirmModal');
        if (!deleteConfirmModal) {
            console.warn("Modal elements not found. Skipping modal setup.");
            // If the modal isn't on the page (e.g., login.html), skip the listeners
        } else {
            const modalCancelBtn = document.getElementById('modalCancelBtn');
            const modalConfirmDeleteBtn = document.getElementById('modalConfirmDeleteBtn');
    
            // Function to control the modal's visibility
            window.showDeleteConfirmation = function showDeleteConfirmation(postId) {
                postIdToDelete = postId;
                deleteConfirmModal.classList.remove('hidden');
            }
    
            function hideDeleteConfirmation() {
                postIdToDelete = null; // <-- This is where the ID is reset
                deleteConfirmModal.classList.add('hidden');
            }
    
            // Attach event listeners to the modal buttons
            modalCancelBtn.addEventListener('click', hideDeleteConfirmation);
    
            modalConfirmDeleteBtn.addEventListener('click', async () => {
                if (postIdToDelete) {

                    // *** THE FIX: Store the ID in a temporary local variable ***
                    const idToDelete = postIdToDelete; 

                    // 1. Hide the modal immediately (resets the global postIdToDelete to null)
                    hideDeleteConfirmation();

                    // 2. Call the API to delete the post using the *stored* local ID
                    const result = await api.deletePost(idToDelete);

                    // 3. Update the UI
                    if (result.ok) {
                        renderFeed(); // Re-render feed on success
                    } else {
                        alert(`Error deleting post: ${result.error || "Deletion failed."}`); 
                    }
                }
            });
        }
    // ===============================================
    // END ROBUST MODAL LOGIC
    // ===============================================

    // 3. WIRE LOGOUT: Replacing auth.logout()
    if (logoutBtn)
        logoutBtn.addEventListener('click', () => {
        api.logout(); // This remains synchronous as it only clears localStorage
        location.href = 'pages/login.html';
    });

    // show user summary in left column if present (User data is fetched from the API)
    const userSummaryEl = document.getElementById('userSummary');
    if (userSummaryEl && user) {
        userSummaryEl.innerHTML = `
        <div style="display:flex;gap:10px;align-items:center">
        <div class="avatar-large">${utils.avatarHTML(user.name,56)}</div>
        <div>
            <div style="font-weight:700">${utils.escapeHtml(user.name)}</div>
            <div class="muted small">${utils.escapeHtml(user.email)}</div>
            </div>
        </div>
        <div style="margin-top:12px">${utils.escapeHtml(user.bio || 'No bio yet')}</div>
        `;
    }

    // 🚫 Brainrot detector setup (Logic remains the same)
    const forbidden = ["sigma", "rizz", "skibidi", "fanum", "goofy", "brainrot"];

    // 4. POST CREATION: Replacing local store logic with API call
    if (postBtn) {
        postBtn.addEventListener('click', async () => { // Handler must be ASYNC
        const text = postInput.value.trim();
        if (!text) return alert('Write something before posting.');

        const lowerText = text.toLowerCase();
        if (forbidden.some(word => lowerText.includes(word))) {
            // 💥 Simulate atomization (Brainrot logic remains the same)
            postInput.classList.add("atomize");

            const boom = new Audio('/assets/boom.mp3');
            boom.volume = 0.3;
            boom.play().catch(() => {}); 

            setTimeout(() => {
                postInput.classList.remove("atomize");
                postInput.value = "";
                alert("🚫 Brainrot detected! Post reduced to atoms.");
            }, 700);
            return;
        }

        // normal post logic - REPLACING local store logic
        const res = await api.createPost(text);

        if (res.ok) {
            postInput.value = '';
            renderFeed(); // Refresh feed
        } else {
            alert(res.error || "Post creation failed.");
        }
    });
    }


    // 5. RENDER FEED FUNCTION: Replacing store.getPosts() with API call
    window.renderFeed = async function renderFeed() { // Function must be ASYNC
        // Fetch posts from backend API
        const posts = await api.getFeed(); 

        if (!feedContainer) return;
        feedContainer.innerHTML = '';
        if (!posts.length) {
            feedContainer.innerHTML =
            '<div class="card muted">No posts yet. Be first to atomize some brainrot.</div>';
            return;
        }
        
        // Loop over API posts (Note the property name changes: created_at, author_email, likes_count, liked_by_me)
        posts.forEach(p => {
            const el = document.createElement('div');
            el.className = 'post card';
            el.innerHTML = `
            <div class="post-header">
                <div class="avatar-sm">${utils.avatarHTML(p.author_name, 38)}</div>
                <div style="flex:1">
                <div style="display:flex;justify-content:space-between;align-items:center">
                    <div>
                    <div class="post-author">${utils.escapeHtml(p.author_name)}</div>
                    <div class="muted small">${utils.timeAgo(p.created_at)}</div>
                    </div>
                    <div class="muted small">${p.likes_count} ♥</div>
                    </div>
                </div>
                </div>
                <div class="post-body">${utils.escapeHtml(p.content)}</div>

                <div class="post-actions">
                <div>
                <button class="btn-ghost btn-like" data-id="${p.id}">
                    ${p.liked_by_me ? 'Unlike' : 'Like'}
                    </button>
                    ${
                    p.author_email === user.email
                    ? `<button class="btn-ghost btn-delete" data-id="${p.id}">Delete</button>`
                    : ''
                }
                </div>
                </div>
            `;
            feedContainer.appendChild(el);
        });

      // 6. ATTACH ASYNC LIKE/DELETE HANDLERS: Replacing local store manipulation
        document.querySelectorAll('.btn-like').forEach(btn => {
            btn.onclick = async () => { // Handler must be ASYNC
                const postId = btn.dataset.id;
                const isCurrentlyLiked = btn.textContent.trim() === 'Unlike';

                // Call appropriate API function
                const res = isCurrentlyLiked 
                    ? await api.unlikePost(postId)
                    : await api.likePost(postId);

                if (res.ok) {
                    renderFeed(); // Re-render feed on success
                } else {
                    alert(res.error || "Could not process like/unlike.");
                }
            };
        });

        // --- CORRECTED DELETE HANDLER (Calls showDeleteConfirmation, which is now global) ---
        // This is only attached if showDeleteConfirmation was successfully defined above.
        document.querySelectorAll('.btn-delete').forEach(btn => {
            btn.onclick = () => { 
                if (window.showDeleteConfirmation) {
                    window.showDeleteConfirmation(btn.dataset.id); 
                } else {
                    alert("Delete handler not initialized correctly.");
                }
            };
        });
        // ---------------------------------
    };

    
    // initial render
    renderFeed();
})();