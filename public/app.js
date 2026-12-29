'use strict';

let activeConversation = null;
const activeRequests = new Map();
const conversationUi = new Map();
let creatingConversation = null;
let loadVersion = 0;
let listVersion = 0;
const draftPrefix = 'ember-node-draft:';

const byId = id => document.getElementById(id);
const status = text => { byId('save-status').textContent = text; };
const uiState = id => {
    const key = id || 'composer';
    if (!conversationUi.has(key)) conversationUi.set(key, { status: '', contextNotice: '', scrollTop: 0 });
    return conversationUi.get(key);
};
const setConversationStatus = (id, text) => {
    uiState(id).status = text;
    if ((activeConversation && activeConversation.id === id) || (!activeConversation && !id)) status(text);
};
const setContextNotice = (id, text) => {
    uiState(id).contextNotice = text || '';
    if (activeConversation && activeConversation.id === id) {
        byId('context-notice').textContent = text || '';
        byId('context-notice').hidden = !text;
    }
};
const draftKey = id => draftPrefix + (id || 'composer');
const getDraft = id => localStorage.getItem(draftKey(id)) || '';
const setDraft = (id, value) => localStorage.setItem(draftKey(id), value);
const clearDraft = id => localStorage.removeItem(draftKey(id));
const requestKey = id => draftPrefix + 'requests:' + id;
const getRequests = id => {
    try { return JSON.parse(localStorage.getItem(requestKey(id)) || '{}'); } catch { return {}; }
};
const setRequests = (id, requests) => localStorage.setItem(requestKey(id), JSON.stringify(requests));
const saveRequest = state => {
    const requests = getRequests(state.conversationId);
    requests[state.requestId] = { requestId: state.requestId, content: state.content };
    setRequests(state.conversationId, requests);
};
const removeRequest = state => {
    const requests = getRequests(state.conversationId);
    delete requests[state.requestId];
    setRequests(state.conversationId, requests);
};

async function request(url, options) {
    const response = await fetch(url, options);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(data.error || 'Request failed');
        error.data = data;
        throw error;
    }
    return data;
}

const isNearBottom = host => host.scrollHeight - host.scrollTop - host.clientHeight < 72;
function updateLatestMessageAction() {
    const host = byId('messages');
    byId('latest-message').hidden = isNearBottom(host);
}
function renderMessages(messages, { scrollTop = 0, followLatest = false } = {}) {
    const host = byId('messages');
    host.replaceChildren();
    messages.forEach(message => {
        const article = document.createElement('article');
        article.className = 'message ' + message.role;
        const label = document.createElement('strong');
        label.textContent = message.role === 'assistant' ? 'Green Fire' : 'Sentinel';
        const content = document.createElement('p');
        content.textContent = message.content;
        article.append(label, content);
        host.append(article);
    });
    host.scrollTop = followLatest ? host.scrollHeight : scrollTop;
    updateLatestMessageAction();
}

function captureMessagePosition() {
    const messages = byId('messages');
    return { scrollTop: messages.scrollTop, followLatest: isNearBottom(messages) };
}

function persistVisibleDraft() {
    setDraft(activeConversation && activeConversation.id, byId('draft').value);
}

function applyConversation(conversation, messagePosition) {
    const messages = byId('messages');
    const sameConversation = activeConversation && activeConversation.id === conversation.id;
    if (sameConversation) uiState(conversation.id).scrollTop = messages.scrollTop;
    activeConversation = conversation;
    byId('chat-title').value = conversation.title;
    byId('draft').value = getDraft(conversation.id);
    const currentUi = uiState(conversation.id);
    renderMessages(conversation.messages, {
        followLatest: messagePosition ? messagePosition.followLatest : sameConversation && isNearBottom(messages),
        scrollTop: messagePosition ? messagePosition.scrollTop : currentUi.scrollTop,
    });
    const activeRequest = activeRequests.get(conversation.id);
    byId('save-note').disabled = byId('send').disabled = Boolean(activeRequest);
    byId('stop').disabled = !activeRequest || Boolean(activeRequest.note);
    const unresolved = Object.values(getRequests(conversation.id));
    const retryTarget = byId('retry-target');
    retryTarget.replaceChildren();
    unresolved.forEach(requestState => {
        const option = new Option(requestState.content.slice(0, 80), requestState.requestId);
        retryTarget.append(option);
    });
    retryTarget.hidden = unresolved.length < 2;
    byId('retry').hidden = Boolean(activeRequest) || !unresolved.length;
    byId('retry').textContent = unresolved.length === 1
        ? 'Retry: ' + unresolved[0].content.slice(0, 48)
        : 'Retry selected unresolved request';
    status(currentUi.status || 'Saved locally.');
    setContextNotice(conversation.id, currentUi.contextNotice || conversation.contextNotice);
    if (conversation.recovery && conversation.recovery.recovered) {
        setConversationStatus(conversation.id, 'Recovered an earlier backup; newer work may be absent.');
    }
}

async function loadConversation(id, { automatic = false } = {}) {
    persistVisibleDraft();
    const version = ++loadVersion;
    const data = await request('/api/conversations/' + encodeURIComponent(id));
    if (version !== loadVersion || (automatic && byId('draft').value)) return;
    applyConversation(data.conversation);
    if (!automatic) closeCompactSidebar();
    for (const button of byId('conversation-list').children) {
        button.className = button.value === id ? 'selected' : '';
    }
}

async function refreshList() {
    const version = ++listVersion;
    const { conversations } = await request('/api/conversations');
    if (version !== listVersion) return;
    const list = byId('conversation-list');
    list.replaceChildren();
    conversations.forEach(conversation => {
        const button = document.createElement('button');
        button.value = conversation.id;
        button.textContent = conversation.title + (conversation.recovery && conversation.recovery.recovered ? ' (recovered)' : '');
        button.className = conversation.id === (activeConversation && activeConversation.id) ? 'selected' : '';
        button.onclick = () => loadConversation(conversation.id).catch(error => status(error.message));
        list.append(button);
    });
    byId('conversation-status').textContent = conversations.length + ' saved chat' + (conversations.length === 1 ? '' : 's');
    return conversations[0];
}

async function createChat() {
    const version = ++loadVersion;
    const { conversation } = await request('/api/conversations', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}),
    });
    if (version === loadVersion) {
        applyConversation(conversation);
        refreshList().catch(() => {});
    }
    return conversation;
}

async function createConversationForFirstMessage(content) {
    if (creatingConversation) return null;
    const version = ++loadVersion;
    creatingConversation = { version, content };
    byId('save-note').disabled = byId('send').disabled = true;
    setConversationStatus(null, 'Creating chat…');
    try {
        const { conversation } = await request('/api/conversations', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}),
        });
        const newerDraft = getDraft(null);
        setDraft(conversation.id, newerDraft);
        clearDraft(null);
        if (version === loadVersion && !activeConversation) applyConversation(conversation);
        refreshList().catch(() => {});
        return conversation;
    } catch (error) {
        setConversationStatus(null, 'Could not create chat: ' + error.message);
        throw error;
    } finally {
        creatingConversation = null;
        if (!activeConversation) byId('save-note').disabled = byId('send').disabled = false;
    }
}

function clearSubmittedDraft(requestState) {
    if (getDraft(requestState.conversationId) !== requestState.content) return;
    clearDraft(requestState.conversationId);
    if (activeConversation && activeConversation.id === requestState.conversationId &&
        byId('draft').value === requestState.content) {
        byId('draft').value = '';
    }
}

async function submitRequest(conversation, requestState) {
    let responseSaved = false;
    activeRequests.set(conversation.id, requestState);
    saveRequest(requestState);
    if (activeConversation && activeConversation.id === conversation.id) {
        byId('save-note').disabled = byId('send').disabled = true;
        byId('stop').disabled = false;
        byId('retry').hidden = true;
    }
    setConversationStatus(conversation.id, 'Saving your message and requesting local AI…');
    try {
        const result = await request('/api/conversations/' + encodeURIComponent(conversation.id) + '/respond', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ requestId: requestState.requestId, content: requestState.content }),
        });
        if (result.outcome === 'response_saved') {
            const messagePosition = activeConversation && activeConversation.id === conversation.id
                ? captureMessagePosition()
                : null;
            clearSubmittedDraft(requestState);
            removeRequest(requestState);
            const notice = result.context && result.context.notice;
            setContextNotice(conversation.id, notice);
            if (activeRequests.get(requestState.conversationId) === requestState) activeRequests.delete(requestState.conversationId);
            if (activeConversation && activeConversation.id === conversation.id) {
                applyConversation(result.conversation, messagePosition);
            }
            responseSaved = true;
            setConversationStatus(conversation.id, 'Message and response saved locally.');
            refreshList().catch(() => {});
        }
    } catch (error) {
        const outcome = error.data && error.data.outcome;
        if (outcome === 'cancelled') setConversationStatus(conversation.id, 'Cancellation confirmed. Your message remains saved.');
        else if (outcome === 'ai_failed') setConversationStatus(conversation.id, 'Your message was saved, but local AI failed. Retry will not duplicate it.');
        else if (outcome === 'save_failed') setConversationStatus(conversation.id, 'Message save failed or could not be confirmed. Your draft remains.');
        else setConversationStatus(conversation.id, error.message);
    } finally {
        if (activeRequests.get(requestState.conversationId) === requestState) activeRequests.delete(requestState.conversationId);
        if (!responseSaved && activeConversation && activeConversation.id === conversation.id) applyConversation(activeConversation);
    }
}

async function saveNote(conversation, rawDraft) {
    const id = conversation.id;
    activeRequests.set(id, { note: true });
    if (activeConversation?.id === id) {
        byId('save-note').disabled = byId('send').disabled = true;
        byId('retry').hidden = true;
    }
    setConversationStatus(id, 'Saving note…');
    let updated;
    try {
        const result = await request('/api/conversations/' + encodeURIComponent(id) + '/messages', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role: 'user', content: rawDraft }),
        });
        updated = result.conversation;
        clearSubmittedDraft({ conversationId: id, content: rawDraft });
        setConversationStatus(id, 'Note saved locally.');
        refreshList().catch(() => {});
    } catch (error) {
        setConversationStatus(id, 'Could not confirm note save. Check the chat before retrying. ' + error.message);
    } finally {
        activeRequests.delete(id);
        if (activeConversation?.id === id) applyConversation(updated || activeConversation, captureMessagePosition());
    }
}

async function sendMessage(event, note = false) {
    event.preventDefault();
    const rawDraft = byId('draft').value;
    const content = rawDraft.trim();
    if (!content) return;
    persistVisibleDraft();
    let conversation = activeConversation;
    if (!conversation) {
        if (creatingConversation) return;
        conversation = await createConversationForFirstMessage(content);
        if (!conversation) return;
    }
    if (activeRequests.has(conversation.id)) {
        status('This chat is still saving or waiting for a response.');
        return;
    }
    if (note) return saveNote(conversation, rawDraft);
    return submitRequest(conversation, { conversationId: conversation.id, requestId: crypto.randomUUID(), content });
}

async function loadRuntime() {
    try {
        const [data, modelData] = await Promise.all([request('/api/status'), request('/api/ai/models')]);
        const ai = data.ai || {};
        const select = byId('model-select');
        const models = Array.isArray(modelData.models) ? modelData.models : [];
        select.replaceChildren();
        if (!modelData.available) {
            select.append(new Option('Runtime unavailable', ''));
            select.disabled = true;
            byId('runtime-status').textContent = 'Unavailable — chats remain usable';
            return;
        }
        if (!models.length) {
            select.append(new Option('No installed models', ''));
            select.disabled = true;
            byId('runtime-status').textContent = 'Available — no installed models';
            return;
        }
        select.disabled = false;
        select.append(...models.map(model => new Option(model.name, model.name)));
        select.value = modelData.selected_model || ai.configuredModel || '';
        byId('runtime-status').textContent = 'Available';
    } catch {
        byId('runtime-status').textContent = 'Unavailable — chats remain usable';
        byId('model-select').replaceChildren(new Option('Runtime unavailable', ''));
        byId('model-select').disabled = true;
    }
}

byId('new-chat').onclick = () => {
    closeCompactSidebar();
    return createChat().catch(error => status(error.message));
};
byId('composer').onsubmit = sendMessage;
byId('save-note').onclick = event => sendMessage(event, true).catch(error => status(error.message));
byId('retry').onclick = () => {
    if (!activeConversation || activeRequests.has(activeConversation.id)) return;
    const unresolved = Object.values(getRequests(activeConversation.id));
    const selectedId = byId('retry-target').value;
    const request = unresolved.length === 1
        ? unresolved[0]
        : unresolved.find(candidate => candidate.requestId === selectedId);
    if (unresolved.length > 1 && !request) {
        setConversationStatus(activeConversation.id, 'Select the unresolved message to retry.');
        return;
    }
    if (request) submitRequest(activeConversation, { ...request, conversationId: activeConversation.id });
};
async function reconcileConversation(conversationId) {
    try {
        const data = await request('/api/conversations/' + encodeURIComponent(conversationId));
        if (activeConversation && activeConversation.id === conversationId) {
            persistVisibleDraft();
            applyConversation(data.conversation);
        }
        refreshList().catch(() => {});
    } catch (error) {
        setConversationStatus(conversationId, error.message);
    }
}
byId('stop').onclick = async () => {
    const requestState = activeConversation && activeRequests.get(activeConversation.id);
    if (!requestState) return;
    try {
        const result = await request('/api/conversations/' + encodeURIComponent(requestState.conversationId) + '/respond/cancel', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ requestId: requestState.requestId }),
        });
        if (result.outcome === 'response_saved') {
            setConversationStatus(requestState.conversationId, 'Response was already saved.');
            reconcileConversation(requestState.conversationId);
        } else if (result.outcome === 'cancellation_unknown') {
            setConversationStatus(requestState.conversationId, 'Cancellation outcome is unknown; your draft remains.');
            reconcileConversation(requestState.conversationId);
        } else setConversationStatus(requestState.conversationId, 'Cancellation requested…');
    } catch (error) { setConversationStatus(requestState.conversationId, error.message); }
};
byId('rename-chat').onclick = async () => {
    if (!activeConversation) return;
    const conversationId = activeConversation.id;
    try {
        const data = await request('/api/conversations/' + encodeURIComponent(activeConversation.id), {
            method: 'PUT', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: byId('chat-title').value }),
        });
        if (activeConversation && activeConversation.id === conversationId) activeConversation = data.conversation;
        status('Name saved locally.');
        refreshList();
    } catch (error) { status(error.message); }
};
byId('delete-chat').onclick = async () => {
    if (!activeConversation || !window.confirm('Delete this chat?')) return;
    const conversationId = activeConversation.id;
    try {
        await request('/api/conversations/' + encodeURIComponent(conversationId), { method: 'DELETE' });
        clearDraft(conversationId);
        localStorage.removeItem(requestKey(conversationId));
        activeRequests.delete(conversationId);
        if (!activeConversation || activeConversation.id !== conversationId) {
            refreshList();
            return;
        }
        activeConversation = null;
        byId('chat-title').value = 'New chat';
        byId('draft').value = getDraft(null);
        renderMessages([]);
        byId('context-notice').textContent = '';
        byId('context-notice').hidden = true;
        byId('save-note').disabled = byId('send').disabled = false;
        byId('stop').disabled = true;
        byId('retry').hidden = byId('retry-target').hidden = true;
        status('Chat deleted.');
        refreshList();
    } catch (error) { status(error.message); }
};
byId('export-chat').onclick = () => {
    if (activeConversation) window.location.href = '/api/conversations/' + encodeURIComponent(activeConversation.id) + '/export';
};
byId('toggle-sidebar').onclick = () => {
    const sidebar = byId('sidebar');
    sidebar.hidden = !sidebar.hidden;
    byId('toggle-sidebar').setAttribute('aria-expanded', String(!sidebar.hidden));
    if (!sidebar.hidden) {
        closePanel('settings', 'settings-button');
        closePanel('instructions', 'instructions-button');
    }
};
const compactScreen = window.matchMedia?.('(max-width: 860px)');
function closeCompactSidebar() {
    if (!compactScreen?.matches) return;
    byId('sidebar').hidden = true;
    byId('toggle-sidebar').setAttribute('aria-expanded', 'false');
}
closeCompactSidebar();
compactScreen?.addEventListener('change', closeCompactSidebar);
const panelOpeners = new Map();
function closePanel(id, buttonId, restoreFocus = false) {
    const panel = byId(id);
    if (panel.hidden) return;
    panel.hidden = true;
    byId(buttonId).setAttribute('aria-expanded', 'false');
    const opener = panelOpeners.get(id);
    if (restoreFocus && opener && typeof opener.focus === 'function') {
        if (id === 'instructions' && opener === byId('instructions-button')) {
            byId('chat-tools').open = true;
        }
        opener.focus();
    }
}
function openPanel(id, buttonId) {
    closeCompactSidebar();
    const panel = byId(id);
    panelOpeners.set(id, byId(buttonId));
    panel.hidden = false;
    byId(buttonId).setAttribute('aria-expanded', 'true');
    closePanel(id === 'settings' ? 'instructions' : 'settings', id === 'settings' ? 'instructions-button' : 'settings-button');
    const tools = byId('chat-tools');
    if (tools) tools.open = false;
}
byId('settings-button').onclick = () => {
    const settings = byId('settings');
    if (settings.hidden) openPanel('settings', 'settings-button');
    else closePanel('settings', 'settings-button', true);
};
byId('model-select').onchange = async () => {
    try {
        const result = await request('/api/ai/models/select', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: byId('model-select').value }),
        });
        if (result.selected_model !== byId('model-select').value) throw new Error('Selected model was not confirmed');
        status('Installed model selected.');
    } catch (error) { status(error.message); }
};
async function loadInstructions(message = '') {
    const host = byId('instruction-files');
    const defaultsHost = byId('instruction-defaults');
    byId('instruction-status').textContent = message;
    try {
        const { files, errors, defaults } = await request('/api/conversations/instructions');
        host.replaceChildren();
        files.forEach(file => {
            const heading = document.createElement('h3');
            heading.textContent = file.label + (file.error ? ' — unavailable' : '');
            const content = document.createElement('pre');
            content.textContent = file.error || file.content;
            host.append(heading, content);
        });
        defaultsHost.replaceChildren();
        (defaults || []).forEach(file => {
            const heading = document.createElement('h4');
            heading.textContent = file.label;
            const content = document.createElement('pre');
            content.textContent = file.content;
            defaultsHost.append(heading, content);
        });
        byId('instruction-status').textContent = message || (errors || []).join(' ');
    } catch (error) {
        byId('instruction-status').textContent = error.message;
        status(error.message);
    }
}
byId('instructions-button').onclick = async () => {
    const panel = byId('instructions');
    if (!panel.hidden) {
        closePanel('instructions', 'instructions-button', true);
        return;
    }
    openPanel('instructions', 'instructions-button');
    await loadInstructions();
};
byId('adopt-defaults-confirm').onchange = () => {
    byId('adopt-defaults').disabled = !byId('adopt-defaults-confirm').checked;
};
byId('adopt-defaults').onclick = async () => {
    if (!byId('adopt-defaults-confirm').checked) return;
    try {
        const result = await request('/api/conversations/instructions/adopt-defaults', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ confirm: 'replace-defaults' }),
        });
        byId('adopt-defaults-confirm').checked = false;
        byId('adopt-defaults').disabled = true;
        await loadInstructions(result.message);
    } catch (error) { byId('instruction-status').textContent = error.message; }
};
byId('draft').addEventListener('input', () => {
    persistVisibleDraft();
});
byId('messages').addEventListener('scroll', () => {
    if (activeConversation) uiState(activeConversation.id).scrollTop = byId('messages').scrollTop;
    updateLatestMessageAction();
});
byId('latest-message').onclick = () => {
    const messages = byId('messages');
    messages.scrollTop = messages.scrollHeight;
    updateLatestMessageAction();
};
byId('close-settings').onclick = () => closePanel('settings', 'settings-button', true);
byId('close-instructions').onclick = () => closePanel('instructions', 'instructions-button', true);
document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (!byId('instructions').hidden) closePanel('instructions', 'instructions-button', true);
    else if (!byId('settings').hidden) closePanel('settings', 'settings-button', true);
    else closeCompactSidebar();
});

byId('draft').value = getDraft(null);
refreshList().then(latest => {
    // Reopen only while the user has neither navigated nor started writing.
    if (latest && loadVersion === 0 && !byId('draft').value) {
        return loadConversation(latest.id, { automatic: true });
    }
}).catch(error => status(error.message));
loadRuntime();
