
(() => {
    "use strict";

    const FAVORITES_KEY = "aiChefFavorites";
    const RECENT_KEY = "aiChefRecent";
    const MAX_FAVORITES = 50;
    const MAX_RECENT = 10;

    const resultElement = document.getElementById("result");
    const resultSection = document.getElementById("result-section");

    if (!resultElement || !resultSection) {
        console.warn("My Kitchen: Recipe result elements were not found.");
        return;
    }

    let activeTab = "favorites";
    let isRestoringRecipe = false;
    let captureTimeout;

    function readStorage(key) {
        try {
            const value = JSON.parse(localStorage.getItem(key) || "[]");
            return Array.isArray(value) ? value : [];
        } catch (error) {
            console.error("My Kitchen: Could not read saved recipes.", error);
            return [];
        }
    }

    function writeStorage(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (error) {
            console.error("My Kitchen: Could not save recipes.", error);
            showKitchenToast("Could not save. Your browser storage may be full.");
            return false;
        }
    }

    function createId() {
        if (window.crypto && typeof window.crypto.randomUUID === "function") {
            return window.crypto.randomUUID();
        }

        return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }

    function getRecipeTitle(content) {
        const temporaryElement = document.createElement("div");
        temporaryElement.innerHTML = content;

        const heading = temporaryElement.querySelector("h1, h2, h3");
        const title = heading?.textContent?.trim();

        return title || "My Recipe";
    }

    function getCurrentRecipe() {
        const content = resultElement.innerHTML.trim();

        if (!content || !resultElement.textContent.trim()) {
            return null;
        }

        return {
            id: createId(),
            title: getRecipeTitle(content),
            content,
            createdAt: new Date().toISOString()
        };
    }

    function showKitchenToast(message) {
        const toast = document.getElementById("toast");

        if (toast) {
            toast.textContent = message;
            toast.classList.add("show");

            window.clearTimeout(showKitchenToast.timeout);
            showKitchenToast.timeout = window.setTimeout(() => {
                toast.classList.remove("show");
            }, 2500);

            return;
        }

        console.info(message);
    }

    function getFavorites() {
        return readStorage(FAVORITES_KEY);
    }

    function getRecentRecipes() {
        return readStorage(RECENT_KEY);
    }

    function updateRecentRecipes(recipe) {
        const recent = getRecentRecipes();

        // Keep only the newest copy of a recipe with the same title.
        const filtered = recent.filter(
            item => item.title?.toLowerCase() !== recipe.title.toLowerCase()
        );

        filtered.unshift(recipe);

        writeStorage(RECENT_KEY, filtered.slice(0, MAX_RECENT));
        renderKitchen();
    }

    function isFavorite(recipe) {
        return getFavorites().some(
            item => item.title?.toLowerCase() === recipe.title.toLowerCase()
        );
    }

    function saveFavorite() {
        const recipe = getCurrentRecipe();

        if (!recipe) {
            showKitchenToast("Generate a recipe before saving it.");
            return;
        }

        const favorites = getFavorites();
        const existingIndex = favorites.findIndex(
            item => item.title?.toLowerCase() === recipe.title.toLowerCase()
        );

        if (existingIndex !== -1) {
            favorites.splice(existingIndex, 1);
            writeStorage(FAVORITES_KEY, favorites);
            updateSaveButton();
            renderKitchen();
            showKitchenToast("Removed from favourites.");
            return;
        }

        if (favorites.length >= MAX_FAVORITES) {
            showKitchenToast(`You can save up to ${MAX_FAVORITES} favourites.`);
            return;
        }

        favorites.unshift(recipe);

        if (!writeStorage(FAVORITES_KEY, favorites)) {
            return;
        }

        updateSaveButton();
        renderKitchen();
        showKitchenToast("Recipe saved to favourites.");
    }

    function updateSaveButton() {
        const button = document.getElementById("save-recipe-button");
        if (!button) return;

        const recipe = getCurrentRecipe();
        const saved = recipe && isFavorite(recipe);

        button.innerHTML = saved
            ? '<i class="fa-solid fa-bookmark"></i> Saved'
            : '<i class="fa-regular fa-bookmark"></i> Save recipe';

        button.classList.toggle("is-saved", Boolean(saved));
        button.setAttribute("aria-pressed", String(Boolean(saved)));
    }

    function addSaveButton() {
        if (document.getElementById("save-recipe-button")) return;

        const copyButton = document.getElementById("copy-button");
        const toolbar = copyButton?.parentElement;

        if (!toolbar) return;

        const button = document.createElement("button");
        button.type = "button";
        button.id = "save-recipe-button";
        button.className = "kitchen-save-button";
        button.innerHTML = '<i class="fa-regular fa-bookmark"></i> Save recipe';
        button.addEventListener("click", saveFavorite);

        toolbar.appendChild(button);
        updateSaveButton();
    }

    function createKitchenSection() {
        if (document.getElementById("my-kitchen")) return;

        const section = document.createElement("section");
        section.id = "my-kitchen";
        section.className = "my-kitchen-section";

        section.innerHTML = `
            <div class="kitchen-container">
                <div class="kitchen-heading">
                    <div>
                        <span class="kitchen-eyebrow">YOUR PERSONAL COOKBOOK</span>
                        <h2>My Kitchen<span>.</span></h2>
                        <p>Your favourite recipes, all in one place.</p>
                    </div>
                    <div class="kitchen-decoration" aria-hidden="true">
                        <i class="fa-solid fa-book-open"></i>
                    </div>
                </div>

                <div class="kitchen-toolbar">
                    <div class="kitchen-tabs" role="tablist" aria-label="My Kitchen recipes">
                        <button
                            type="button"
                            class="kitchen-tab is-active"
                            data-kitchen-tab="favorites"
                            role="tab"
                            aria-selected="true">
                            <i class="fa-regular fa-bookmark"></i>
                            Favourites
                            <span id="favorites-count">0</span>
                        </button>

                        <button
                            type="button"
                            class="kitchen-tab"
                            data-kitchen-tab="recent"
                            role="tab"
                            aria-selected="false">
                            <i class="fa-solid fa-clock-rotate-left"></i>
                            Recently cooked
                            <span id="recent-count">0</span>
                        </button>
                    </div>

                    <button type="button" id="clear-recent-button" class="kitchen-clear-button" hidden>
                        Clear history
                    </button>
                </div>

                <div id="kitchen-favorites" class="kitchen-grid" role="tabpanel"></div>
                <div id="kitchen-recent" class="kitchen-grid" role="tabpanel" hidden></div>
            </div>
        `;

        const footer = document.querySelector("footer");

        if (footer) {
            footer.parentElement.insertBefore(section, footer);
        } else {
            document.body.appendChild(section);
        }

        section.addEventListener("click", handleKitchenClick);

        section.querySelectorAll("[data-kitchen-tab]").forEach(button => {
            button.addEventListener("click", () => {
                switchTab(button.dataset.kitchenTab);
            });
        });

        document.getElementById("clear-recent-button")
            .addEventListener("click", clearRecentRecipes);
    }

    function switchTab(tab) {
        activeTab = tab === "recent" ? "recent" : "favorites";

        const favoritesPanel = document.getElementById("kitchen-favorites");
        const recentPanel = document.getElementById("kitchen-recent");
        const clearButton = document.getElementById("clear-recent-button");

        favoritesPanel.hidden = activeTab !== "favorites";
        recentPanel.hidden = activeTab !== "recent";
        clearButton.hidden = activeTab !== "recent";

        document.querySelectorAll("[data-kitchen-tab]").forEach(button => {
            const selected = button.dataset.kitchenTab === activeTab;

            button.classList.toggle("is-active", selected);
            button.setAttribute("aria-selected", String(selected));
        });
    }

    function createRecipeCard(recipe, type) {
        const card = document.createElement("article");
        card.className = "kitchen-recipe-card";

        const icon = type === "favorites" ? "fa-bookmark" : "fa-clock";

        const date = recipe.createdAt
            ? new Date(recipe.createdAt).toLocaleDateString(undefined, {
                day: "numeric",
                month: "short",
                year: "numeric"
            })
            : "";

        const title = document.createElement("h3");
        title.textContent = recipe.title || "My Recipe";

        const dateElement = document.createElement("p");
        dateElement.className = "kitchen-recipe-date";
        dateElement.innerHTML = `<i class="fa-regular ${icon}"></i> ${date}`;

        const actions = document.createElement("div");
        actions.className = "kitchen-card-actions";

        const viewButton = document.createElement("button");
        viewButton.type = "button";
        viewButton.className = "kitchen-view-button";
        viewButton.dataset.action = "view";
        viewButton.dataset.recipeId = recipe.id;
        viewButton.dataset.recipeType = type;
        viewButton.textContent = "View recipe";

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "kitchen-remove-button";
        removeButton.dataset.action = "remove";
        removeButton.dataset.recipeId = recipe.id;
        removeButton.dataset.recipeType = type;
        removeButton.setAttribute("aria-label", `Remove ${recipe.title}`);
        removeButton.innerHTML = '<i class="fa-regular fa-trash-can"></i>';

        actions.append(viewButton, removeButton);
        card.append(title, dateElement, actions);

        return card;
    }

    function renderRecipeList(container, recipes, type, emptyTitle, emptyText) {
        container.replaceChildren();

        if (recipes.length === 0) {
            const empty = document.createElement("div");
            empty.className = "kitchen-empty-state";

            const icon = document.createElement("i");
            icon.className = type === "favorites"
                ? "fa-regular fa-bookmark"
                : "fa-solid fa-utensils";

            const heading = document.createElement("h3");
            heading.textContent = emptyTitle;

            const description = document.createElement("p");
            description.textContent = emptyText;

            empty.append(icon, heading, description);
            container.appendChild(empty);
            return;
        }

        recipes.forEach(recipe => {
            container.appendChild(createRecipeCard(recipe, type));
        });
    }

    function renderKitchen() {
        const favorites = getFavorites();
        const recent = getRecentRecipes();

        document.getElementById("favorites-count").textContent = favorites.length;
        document.getElementById("recent-count").textContent = recent.length;

        renderRecipeList(
            document.getElementById("kitchen-favorites"),
            favorites,
            "favorites",
            "No favourites yet",
            "Save a recipe you love and it will appear here."
        );

        renderRecipeList(
            document.getElementById("kitchen-recent"),
            recent,
            "recent",
            "No recipes yet",
            "Recipes you generate will appear here automatically."
        );

        switchTab(activeTab);
        updateSaveButton();
    }

    function findRecipe(id, type) {
        const recipes = type === "favorites" ? getFavorites() : getRecentRecipes();
        return recipes.find(recipe => recipe.id === id);
    }

    function viewRecipe(id, type) {
        const recipe = findRecipe(id, type);
        if (!recipe) return;

        isRestoringRecipe = true;

        const safeContent = window.DOMPurify
            ? DOMPurify.sanitize(recipe.content)
            : recipe.content;

        resultElement.innerHTML = safeContent;

        resultSection.hidden = false;
        resultSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

        // Reapply the existing recipe enhancements when available.
        if (typeof window.enhanceRecipe === "function") {
            window.enhanceRecipe();
        }

        addSaveButton();
        updateSaveButton();

        window.setTimeout(() => {
            isRestoringRecipe = false;
        }, 700);
    }

    function removeRecipe(id, type) {
        const key = type === "favorites" ? FAVORITES_KEY : RECENT_KEY;
        const recipes = readStorage(key);
        const updated = recipes.filter(recipe => recipe.id !== id);

        writeStorage(key, updated);
        renderKitchen();
        showKitchenToast(
            type === "favorites"
                ? "Removed from favourites."
                : "Recipe removed from history."
        );
    }

    function handleKitchenClick(event) {
        const button = event.target.closest("button[data-action]");
        if (!button) return;

        const { action, recipeId, recipeType } = button.dataset;

        if (action === "view") {
            viewRecipe(recipeId, recipeType);
        } else if (action === "remove") {
            removeRecipe(recipeId, recipeType);
        }
    }

    function clearRecentRecipes() {
        const recent = getRecentRecipes();

        if (recent.length === 0) {
            showKitchenToast("Your history is already empty.");
            return;
        }

        if (!window.confirm("Clear all recently cooked recipes?")) {
            return;
        }

        localStorage.removeItem(RECENT_KEY);
        renderKitchen();
        showKitchenToast("Recent recipes cleared.");
    }

    function captureGeneratedRecipe() {
        if (isRestoringRecipe) return;

        const recipe = getCurrentRecipe();
        if (!recipe) return;

        updateRecentRecipes(recipe);
        addSaveButton();
    }

    function observeRecipeChanges() {
        const observer = new MutationObserver(() => {
            if (isRestoringRecipe) return;

            window.clearTimeout(captureTimeout);
            captureTimeout = window.setTimeout(captureGeneratedRecipe, 800);
        });

        observer.observe(resultElement, {
            childList: true,
            subtree: true
        });
    }

    function init() {
        createKitchenSection();
        renderKitchen();
        addSaveButton();
        observeRecipeChanges();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
