let allPosts = [];
let currentPostId = null;
let editingPostId = null;
let searchTimeout = null;

function formatDate(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatRelativeDate(dateStr) {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = Math.floor((now - date) / 1000);

  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return formatDate(dateStr);
}

function renderContentAsHTML(content) {
  return content
    .split(/\n\n+/)
    .map(para => `<p>${para.replace(/\n/g, '<br>')}</p>`)
    .join('');
}

function getInitial(username) {
  return (username || '?')[0].toUpperCase();
}

function renderPostCard(post, delay = 0) {
  const card = document.createElement('article');
  card.className = 'post-card';
  card.setAttribute('data-post-id', post.id);
  card.setAttribute('aria-label', `Post: ${post.title}`);
  card.style.animationDelay = `${delay}ms`;

  const titleInitial = post.title[0].toUpperCase();

  card.innerHTML = `
    <div class="post-card-cover">
      <div class="post-card-cover-bg" style="background: ${post.cover_color}">
        <div class="post-card-cover-pattern"></div>
        <div class="post-card-cover-letter">${titleInitial}</div>
      </div>
    </div>
    <div class="post-card-body">
      <div class="post-card-meta">
        <div class="author-avatar-sm" style="background: ${post.author_avatar_color || '#7c3aed'}">
          ${getInitial(post.author_username)}
        </div>
        <span class="post-card-author">${escapeHtml(post.author_username)}</span>
        <span class="post-card-dot">•</span>
        <span class="post-card-date">${formatRelativeDate(post.created_at)}</span>
      </div>
      <h3 class="post-card-title">${escapeHtml(post.title)}</h3>
      <p class="post-card-excerpt">${escapeHtml(post.excerpt || '')}</p>
      <div class="post-card-footer">
        <span class="post-comment-count">
          <span>💬</span>
          <span>${post.comment_count || 0} comment${post.comment_count !== 1 ? 's' : ''}</span>
        </span>
        <span class="post-card-read-btn">Read →</span>
      </div>
    </div>
  `;

  card.addEventListener('click', () => navigateTo('post', post.id));
  return card;
}

async function loadPosts(query = '') {
  const grid = document.getElementById('posts-grid');
  const loading = document.getElementById('posts-loading');
  const empty = document.getElementById('posts-empty');

  grid.innerHTML = '';
  loading.classList.remove('hidden');
  empty.classList.add('hidden');

  try {
    const params = query ? { search: query } : {};
    allPosts = await PostsAPI.list(params);

    loading.classList.add('hidden');

    if (allPosts.length === 0) {
      empty.classList.remove('hidden');
      return;
    }

    allPosts.forEach((post, i) => {
      const card = renderPostCard(post, i * 60);
      grid.appendChild(card);
    });
  } catch (err) {
    loading.classList.add('hidden');
    showToast('Failed to load posts. Please refresh.', 'error');
  }
}

async function loadPost(postId) {
  const container = document.getElementById('post-detail-content');
  container.innerHTML = `<div class="skeleton-card" style="height:300px; border-radius:16px;"></div>`;

  try {
    const post = await PostsAPI.get(postId);
    currentPostId = post.id;

    const user = getCurrentUser();
    const isOwner = user && user.id === post.author_id;
    const titleInitial = post.title[0].toUpperCase();

    container.innerHTML = `
      <div class="post-detail-cover">
        <div class="post-detail-cover-bg" style="background: ${post.cover_color}">
          <div class="post-detail-cover-pattern"></div>
          <div class="post-detail-cover-letter">${titleInitial}</div>
        </div>
      </div>

      <div class="post-detail-meta">
        <div class="author-chip">
          <div class="author-avatar-md" style="background: ${post.author_avatar_color || '#7c3aed'}">
            ${getInitial(post.author_username)}
          </div>
          <span class="author-chip-name">${escapeHtml(post.author_username)}</span>
        </div>
        <span class="post-detail-date">📅 ${formatDate(post.created_at)}</span>
        ${post.updated_at !== post.created_at ? `<span class="post-detail-date" style="font-style:italic">edited ${formatRelativeDate(post.updated_at)}</span>` : ''}
        ${isOwner ? `
          <div class="post-detail-actions">
            <button class="btn btn-ghost btn-sm" id="edit-post-btn">✏️ Edit</button>
            <button class="btn btn-danger btn-sm" id="delete-post-btn">🗑️ Delete</button>
          </div>
        ` : ''}
      </div>

      <h1 class="post-detail-title">${escapeHtml(post.title)}</h1>
      <div class="post-detail-body">${renderContentAsHTML(post.content)}</div>
    `;

    if (isOwner) {
      document.getElementById('edit-post-btn').addEventListener('click', () => {
        openEditor(post);
      });
      document.getElementById('delete-post-btn').addEventListener('click', () => {
        showConfirm(
          'Delete Post?',
          'This will permanently delete your post and all its comments.',
          async () => {
            try {
              await PostsAPI.delete(post.id);
              showToast('Post deleted.', 'success');
              navigateTo('home');
            } catch (err) {
              showToast(err.message, 'error');
            }
          }
        );
      });
    }

    renderComments(post.comments || [], post.id);

  } catch (err) {
    container.innerHTML = `<div class="empty-state">
      <div class="empty-icon">😕</div>
      <h3>Post not found</h3>
      <p>This post may have been deleted.</p>
      <button class="btn btn-ghost" onclick="navigateTo('home')">Back to Feed</button>
    </div>`;
  }
}

function openEditor(existingPost = null) {
  editingPostId = existingPost ? existingPost.id : null;

  document.getElementById('editor-title').value = existingPost ? existingPost.title : '';
  document.getElementById('editor-content').value = existingPost ? existingPost.content : '';
  document.getElementById('editor-btn-text').textContent = existingPost ? 'Save Changes' : 'Publish Post';
  document.getElementById('editor-status').textContent = '';
  updateEditorCharCount();

  navigateTo('editor');
  document.getElementById('editor-title').focus();
}

function updateEditorCharCount() {
  const content = document.getElementById('editor-content').value;
  document.getElementById('editor-char-count').textContent =
    `${content.length.toLocaleString()} character${content.length !== 1 ? 's' : ''}`;
}

async function publishPost() {
  const title = document.getElementById('editor-title').value.trim();
  const content = document.getElementById('editor-content').value.trim();
  const btn = document.getElementById('editor-publish-btn');
  const btnText = document.getElementById('editor-btn-text');
  const status = document.getElementById('editor-status');

  if (!title) {
    showToast('Please add a title.', 'error');
    document.getElementById('editor-title').focus();
    return;
  }
  if (title.length < 5) {
    showToast('Title must be at least 5 characters.', 'error');
    return;
  }
  if (!content || content.length < 20) {
    showToast('Content must be at least 20 characters.', 'error');
    document.getElementById('editor-content').focus();
    return;
  }

  btn.disabled = true;
  btnText.textContent = editingPostId ? 'Saving…' : 'Publishing…';
  status.textContent = '';

  try {
    let post;
    if (editingPostId) {
      post = await PostsAPI.update(editingPostId, title, content);
      showToast('Post updated successfully! ✓', 'success');
      editingPostId = null;
      navigateTo('post', post.id);
    } else {
      post = await PostsAPI.create(title, content);
      showToast('Post published! 🎉', 'success');
      navigateTo('post', post.id);
    }
  } catch (err) {
    showToast(err.message, 'error');
    status.textContent = err.message;
  } finally {
    btn.disabled = false;
    btnText.textContent = editingPostId ? 'Save Changes' : 'Publish Post';
  }
}

async function loadProfilePosts() {
  const user = getCurrentUser();
  if (!user) return;

  document.getElementById('profile-name').textContent = user.username;
  document.getElementById('profile-avatar-letter').textContent = user.username[0].toUpperCase();
  const profileAvatar = document.getElementById('profile-avatar');
  profileAvatar.style.background = user.avatar_color || 'var(--gradient-primary)';
  document.getElementById('profile-meta').textContent =
    `Member since ${formatDate(user.created_at || new Date())}`;

  const list = document.getElementById('profile-posts-list');
  const empty = document.getElementById('profile-posts-empty');
  list.innerHTML = '';
  empty.classList.add('hidden');

  try {
    const posts = await PostsAPI.list({ author: user.username });
    document.getElementById('profile-stats').textContent =
      `${posts.length} post${posts.length !== 1 ? 's' : ''}`;

    if (posts.length === 0) {
      empty.classList.remove('hidden');
      return;
    }

    posts.forEach((post, i) => {
      const item = renderProfilePostItem(post, i);
      list.appendChild(item);
    });
  } catch (err) {
    showToast('Failed to load your posts.', 'error');
  }
}

function renderProfilePostItem(post, delay = 0) {
  const item = document.createElement('div');
  item.className = 'post-list-item';
  item.style.animationDelay = `${delay * 60}ms`;
  const titleInitial = post.title[0].toUpperCase();

  item.innerHTML = `
    <div class="post-list-cover" style="background: ${post.cover_color}">
      ${titleInitial}
    </div>
    <div class="post-list-info">
      <div class="post-list-title">${escapeHtml(post.title)}</div>
      <div class="post-list-excerpt">${escapeHtml(post.excerpt || '')}</div>
      <div class="post-list-meta">${formatDate(post.created_at)} · ${post.comment_count || 0} comment${post.comment_count !== 1 ? 's' : ''}</div>
    </div>
    <div class="post-list-actions">
      <button class="btn btn-ghost btn-sm edit-btn" data-id="${post.id}">✏️ Edit</button>
      <button class="btn btn-danger btn-sm delete-btn" data-id="${post.id}">🗑️</button>
    </div>
  `;

  item.querySelector('.post-list-info').addEventListener('click', () => navigateTo('post', post.id));
  item.querySelector('.post-list-cover').addEventListener('click', () => navigateTo('post', post.id));

  item.querySelector('.edit-btn').addEventListener('click', async (e) => {
    e.stopPropagation();
    try {
      const fullPost = await PostsAPI.get(post.id);
      openEditor(fullPost);
    } catch {
      showToast('Could not load post for editing.', 'error');
    }
  });

  item.querySelector('.delete-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    showConfirm(
      'Delete Post?',
      `"${post.title}" and all its comments will be permanently deleted.`,
      async () => {
        try {
          await PostsAPI.delete(post.id);
          item.remove();
          showToast('Post deleted.', 'success');
          loadProfilePosts();
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    );
  });

  return item;
}

function initPostsListeners() {
  document.getElementById('nav-write-btn').addEventListener('click', () => {
    if (!isAuthenticated()) { openAuthModal('login'); return; }
    openEditor();
  });

  document.getElementById('hero-start-btn').addEventListener('click', () => {
    if (isAuthenticated()) openEditor();
    else openAuthModal('register');
  });
  document.getElementById('hero-explore-btn').addEventListener('click', () => {
    document.querySelector('.posts-section')?.scrollIntoView({ behavior: 'smooth' });
  });

  document.getElementById('empty-write-btn').addEventListener('click', () => {
    if (isAuthenticated()) openEditor();
    else openAuthModal('register');
  });

  document.getElementById('profile-write-btn').addEventListener('click', () => openEditor());

  document.getElementById('back-to-home-btn').addEventListener('click', () => navigateTo('home'));
  document.getElementById('editor-back-btn').addEventListener('click', () => {
    if (editingPostId) navigateTo('post', editingPostId);
    else navigateTo('home');
  });

  document.getElementById('editor-publish-btn').addEventListener('click', publishPost);
  document.getElementById('editor-content').addEventListener('input', updateEditorCharCount);

  document.getElementById('editor-title').addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') publishPost();
  });
  document.getElementById('editor-content').addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') publishPost();
  });

  document.getElementById('search-input').addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    const q = e.target.value.trim();
    searchTimeout = setTimeout(() => {
      if (document.getElementById('view-home').classList.contains('active')) {
        loadPosts(q);
      }
    }, 400);
  });

  document.getElementById('nav-logo-btn').addEventListener('click', (e) => {
    e.preventDefault();
    navigateTo('home');
  });

  window.addEventListener('scroll', () => {
    const navbar = document.getElementById('navbar');
    navbar.classList.toggle('scrolled', window.scrollY > 20);
  });
}

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
