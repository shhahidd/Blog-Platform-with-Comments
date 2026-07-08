function renderComments(comments, postId) {
  const list = document.getElementById('comments-list');
  const countEl = document.getElementById('comments-count');
  const user = getCurrentUser();

  countEl.textContent = comments.length;
  list.innerHTML = '';

  const formWrapper = document.getElementById('comment-form-wrapper');
  const loginPrompt = document.getElementById('comment-login-prompt');

  if (user) {
    formWrapper.classList.remove('hidden');
    loginPrompt.classList.add('hidden');
    document.getElementById('comment-form-avatar-letter').textContent =
      user.username[0].toUpperCase();
    document.getElementById('comment-form-avatar').style.background =
      user.avatar_color || 'var(--gradient-primary)';
    document.getElementById('submit-comment-btn').dataset.postId = postId;
  } else {
    formWrapper.classList.add('hidden');
    loginPrompt.classList.remove('hidden');
  }

  if (comments.length === 0) {
    list.innerHTML = `
      <div style="text-align:center; padding: 40px 0; color: var(--text-muted); font-size:14px;">
        <div style="font-size:36px; margin-bottom:12px;">💬</div>
        No comments yet. Be the first to share your thoughts!
      </div>
    `;
    return;
  }

  comments.forEach((comment, i) => {
    const item = renderCommentItem(comment, user, i);
    list.appendChild(item);
  });
}

function renderCommentItem(comment, currentUser, delay = 0) {
  const item = document.createElement('div');
  item.className = 'comment-item';
  item.setAttribute('data-comment-id', comment.id);
  item.style.animationDelay = `${delay * 50}ms`;

  const isOwner = currentUser && currentUser.id === comment.author_id;
  const initial = (comment.author_username || '?')[0].toUpperCase();

  item.innerHTML = `
    <div class="comment-header">
      <div class="author-avatar-sm" style="background: ${comment.author_avatar_color || '#7c3aed'}">
        ${initial}
      </div>
      <span class="comment-author-name">${escapeHtml(comment.author_username)}</span>
      ${isOwner ? `<button class="comment-delete-btn" data-comment-id="${comment.id}" aria-label="Delete comment">🗑️ Delete</button>` : ''}
      <span class="comment-date">${formatRelativeDate(comment.created_at)}</span>
    </div>
    <div class="comment-content">${escapeHtml(comment.content)}</div>
  `;

  if (isOwner) {
    item.querySelector('.comment-delete-btn').addEventListener('click', () => {
      showConfirm(
        'Delete Comment?',
        'Your comment will be permanently removed.',
        async () => {
          try {
            await CommentsAPI.delete(comment.id);
            item.remove();
            const countEl = document.getElementById('comments-count');
            countEl.textContent = parseInt(countEl.textContent) - 1;
            showToast('Comment deleted.', 'success');
            const list = document.getElementById('comments-list');
            if (list.children.length === 0) {
              renderComments([], currentPostId);
            }
          } catch (err) {
            showToast(err.message, 'error');
          }
        }
      );
    });
  }

  return item;
}

async function submitComment() {
  const input = document.getElementById('comment-input');
  const btn = document.getElementById('submit-comment-btn');
  const postId = btn.dataset.postId;
  const content = input.value.trim();

  if (!content) {
    showToast('Comment cannot be empty.', 'error');
    input.focus();
    return;
  }
  if (content.length > 2000) {
    showToast('Comment is too long (max 2000 characters).', 'error');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Posting…';

  try {
    const comment = await CommentsAPI.create(parseInt(postId), content);

    const list = document.getElementById('comments-list');
    if (list.querySelector('div[style]')) list.innerHTML = '';

    const user = getCurrentUser();
    const item = renderCommentItem(comment, user);
    list.appendChild(item);

    const countEl = document.getElementById('comments-count');
    countEl.textContent = parseInt(countEl.textContent) + 1;

    input.value = '';
    document.getElementById('comment-char-count').textContent = '0 / 2000';

    showToast('Comment posted! 💬', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Post Comment';
  }
}

function initCommentsListeners() {
  document.getElementById('submit-comment-btn').addEventListener('click', submitComment);

  document.getElementById('comment-input').addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') submitComment();
  });

  document.getElementById('comment-input').addEventListener('input', (e) => {
    const len = e.target.value.length;
    const charCount = document.getElementById('comment-char-count');
    charCount.textContent = `${len} / 2000`;
    charCount.style.color = len > 1800 ? '#f59e0b' : len > 1950 ? '#ef4444' : '';
  });

  document.getElementById('comment-login-btn').addEventListener('click', () => openAuthModal('login'));
  document.getElementById('comment-register-btn').addEventListener('click', () => openAuthModal('register'));
}
