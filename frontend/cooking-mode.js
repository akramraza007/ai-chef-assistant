
(() => {
    "use strict";

    const result = document.getElementById("result");

    if (!result) return;

    let overlay = null;
    let currentStep = 0;
    let cookingSteps = [];
    let ingredients = [];
    let completedSteps = new Set();
    let completedIngredients = new Set();
    let previousBodyOverflow = "";
    let keyboardListenerAdded = false;

    const normalize = value =>
        String(value || "").replace(/\s+/g, " ").trim();

    function getHeadingName(element) {
        if (!element || !/^H[1-6]$/.test(element.tagName)) {
            return "";
        }

        return normalize(element.textContent)
            .replace(/[#*:]/g, "")
            .toLowerCase();
    }

    function findHeading(keywords) {
        return Array.from(result.querySelectorAll("h1,h2,h3,h4,h5,h6"))
            .find(heading => {
                const name = getHeadingName(heading);

                return keywords.some(keyword =>
                    name === keyword ||
                    name.startsWith(keyword + " ") ||
                    name.startsWith(keyword + ":")
                );
            });
    }

    function getSectionText(keywords) {
        const heading = findHeading(keywords);

        if (!heading) return "";

        const parts = [];
        let current = heading.nextElementSibling;

        while (current) {
            if (/^H[1-6]$/.test(current.tagName)) break;

            parts.push(current.innerText || current.textContent || "");
            current = current.nextElementSibling;
        }

        return parts.join("\n");
    }

    function getSectionListItems(keywords) {
        const heading = findHeading(keywords);

        if (!heading) return [];

        const items = [];
        let current = heading.nextElementSibling;

        while (current) {
            if (/^H[1-6]$/.test(current.tagName)) break;

            if (current.matches("ol, ul")) {
                current.querySelectorAll(":scope > li").forEach(item => {
                    const clone = item.cloneNode(true);

                    clone.querySelectorAll("ol, ul").forEach(nested => {
                        nested.remove();
                    });

                    const text = normalize(clone.textContent);
                    if (text) items.push(text);
                });
            } else {
                current.querySelectorAll("ol > li, ul > li").forEach(item => {
                    const clone = item.cloneNode(true);

                    clone.querySelectorAll("ol, ul").forEach(nested => {
                        nested.remove();
                    });

                    const text = normalize(clone.textContent);
                    if (text) items.push(text);
                });

                if (current.matches("li")) {
                    const text = normalize(current.textContent);
                    if (text) items.push(text);
                }
            }

            current = current.nextElementSibling;
        }

        return items;
    }

    function parseNumberedSteps(text) {
        if (!text) return [];

        const lines = text
            .replace(/\r/g, "")
            .split("\n")
            .map(line => line.trim())
            .filter(Boolean);

        const steps = [];
        let activeStep = "";

        const stepPattern =
            /^(?:(?:step|instruction)\s*)?\d{1,2}\s*[.)\-:]\s*(.+)$/i;

        lines.forEach(line => {
            const match = line.match(stepPattern);

            if (match) {
                if (activeStep) steps.push(activeStep);
                activeStep = match[1].trim();
            } else if (activeStep) {
                activeStep += " " + line;
            }
        });

        if (activeStep) steps.push(activeStep);

        return steps.filter(Boolean);
    }

    function parseBulletSteps(text) {
        if (!text) return [];

        return text
            .split("\n")
            .map(line => line.trim())
            .filter(line => /^[-*•]\s+/.test(line))
            .map(line => line.replace(/^[-*•]\s+/, "").trim())
            .filter(Boolean);
    }

    function extractInstructions() {
        const headings = [
            "instructions",
            "directions",
            "cooking instructions",
            "cooking method",
            "method",
            "preparation steps",
            "steps"
        ];

        const sectionItems = getSectionListItems(headings);

        if (sectionItems.length) {
            return sectionItems;
        }

        const sectionText = getSectionText(headings);
        const numberedSteps = parseNumberedSteps(sectionText);

        if (numberedSteps.length) {
            return numberedSteps;
        }

        const bulletSteps = parseBulletSteps(sectionText);

        if (bulletSteps.length) {
            return bulletSteps;
        }

        return [];
    }

    function extractIngredients() {
        const headings = ["ingredients"];

        const listItems = getSectionListItems(headings);

        if (listItems.length) return listItems;

        const sectionText = getSectionText(headings);

        return sectionText
            .split("\n")
            .map(line => line.trim())
            .filter(line => /^[-*•]\s+/.test(line))
            .map(line => line.replace(/^[-*•]\s+/, "").trim())
            .filter(Boolean);
    }

    function addCookingButton() {
        const copyButton = document.getElementById("copy-button");

        if (!copyButton) return;

        if (document.getElementById("start-cooking-mode")) return;

        const button = document.createElement("button");

        button.id = "start-cooking-mode";
        button.className = "cooking-mode-trigger";
        button.type = "button";
        button.innerHTML = `
            <i class="fa-solid fa-fire-burner"></i>
            <span>Start cooking</span>
        `;

        button.addEventListener("click", startCookingMode);

        copyButton.insertAdjacentElement("afterend", button);
    }

    function createOverlay() {
        const element = document.createElement("div");

        element.id = "cooking-mode-overlay";
        element.className = "cooking-mode-overlay";

        element.innerHTML = `
            <section class="cooking-mode-panel"
                role="dialog"
                aria-modal="true"
                aria-labelledby="cooking-title">

                <header class="cooking-mode-header">
                    <div>
                        <span class="cooking-mode-eyebrow">COOKING MODE</span>
                        <h2 id="cooking-title">Let's get cooking.</h2>
                    </div>

                    <button class="cooking-close-button"
                        id="cooking-close"
                        type="button"
                        aria-label="Close cooking mode">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </header>

                <div class="cooking-progress-area">
                    <div class="cooking-progress-label">
                        <span id="cooking-step-count">Step 1</span>
                        <span id="cooking-progress-text">0% completed</span>
                    </div>

                    <div class="cooking-progress-track"
                        id="cooking-progress-track"
                        role="progressbar"
                        aria-valuemin="0"
                        aria-valuemax="100"
                        aria-valuenow="0">
                        <div class="cooking-progress-fill"
                            id="cooking-progress-fill"></div>
                    </div>
                </div>

                <div id="cooking-main-content">
                    <div class="cooking-mode-body">
                        <div>
                            <article class="cooking-step-card">
                                <span class="cooking-step-label">CURRENT STEP</span>
                                <div class="cooking-step-number"
                                    id="cooking-step-number">01</div>
                                <p id="cooking-step-description"></p>
                            </article>

                            <div class="cooking-step-complete">
                                <button id="cooking-complete-step" type="button">
                                    <i class="fa-solid fa-check"></i>
                                    Mark as complete
                                </button>
                            </div>
                        </div>

                        <aside class="cooking-ingredients">
                            <div class="cooking-ingredients-heading">
                                <h3>Ingredients</h3>
                                <span id="cooking-ingredient-count">0 items</span>
                            </div>

                            <p class="cooking-ingredient-hint">
                                Tick ingredients as you prepare them.
                            </p>

                            <div id="cooking-ingredient-list"></div>
                        </aside>
                    </div>

                    <footer class="cooking-mode-footer">
                        <button id="cooking-previous"
                            class="cooking-nav-button"
                            type="button">
                            <i class="fa-solid fa-arrow-left"></i>
                            Previous
                        </button>

                        <button id="cooking-next"
                            class="cooking-next-button"
                            type="button">
                            Next step
                            <i class="fa-solid fa-arrow-right"></i>
                        </button>
                    </footer>
                </div>

                <div id="cooking-finish-screen"
                    class="cooking-finish-screen"
                    hidden>
                    <div class="cooking-finish-icon">
                        <i class="fa-solid fa-check"></i>
                    </div>

                    <span class="cooking-mode-eyebrow">WELL DONE</span>
                    <h2>Beautifully done.</h2>

                    <p>
                        You've reached the end of the recipe.
                        Enjoy your freshly prepared meal!
                    </p>

                    <div class="cooking-finish-stats">
                        <div>
                            <strong id="cooking-completed-count">0</strong>
                            <span>Steps completed</span>
                        </div>

                        <div>
                            <strong id="cooking-total-count">0</strong>
                            <span>Total steps</span>
                        </div>
                    </div>

                    <button id="cooking-finish-close" type="button">
                        Finish cooking
                        <i class="fa-solid fa-check"></i>
                    </button>

                    <button id="cooking-restart" type="button">
                        <i class="fa-solid fa-rotate-left"></i>
                        Start again
                    </button>
                </div>
            </section>
        `;

        document.body.appendChild(element);

        return element;
    }

    function renderIngredients() {
        const container = document.getElementById("cooking-ingredient-list");
        const count = document.getElementById("cooking-ingredient-count");

        container.innerHTML = "";
        count.textContent = `${ingredients.length} items`;

        if (!ingredients.length) {
            container.innerHTML = `
                <p class="cooking-no-ingredients">
                    No ingredients were found in this recipe.
                </p>
            `;
            return;
        }

        ingredients.forEach((ingredient, index) => {
            const label = document.createElement("label");
            label.className = "cooking-ingredient-item";

            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.checked = completedIngredients.has(index);

            const text = document.createElement("span");
            text.textContent = ingredient;

            if (checkbox.checked) {
                label.classList.add("is-checked");
            }

            checkbox.addEventListener("change", () => {
                if (checkbox.checked) {
                    completedIngredients.add(index);
                    label.classList.add("is-checked");
                } else {
                    completedIngredients.delete(index);
                    label.classList.remove("is-checked");
                }
            });

            label.append(checkbox, text);
            container.appendChild(label);
        });
    }

    function updateProgress() {
        const total = cookingSteps.length;
        const percentage = Math.round(((currentStep + 1) / total) * 100);

        document.getElementById("cooking-progress-fill").style.width =
            `${percentage}%`;

        document.getElementById("cooking-progress-text").textContent =
            `${percentage}% completed`;

        document.getElementById("cooking-progress-track")
            .setAttribute("aria-valuenow", percentage);

        document.getElementById("cooking-step-count").textContent =
            `Step ${currentStep + 1} of ${total}`;
    }

    function updateStep() {
        document.getElementById("cooking-step-description").textContent =
            cookingSteps[currentStep];

        document.getElementById("cooking-step-number").textContent =
            String(currentStep + 1).padStart(2, "0");

        document.getElementById("cooking-previous").disabled =
            currentStep === 0;

        document.getElementById("cooking-next").innerHTML =
            currentStep === cookingSteps.length - 1
                ? 'Finish <i class="fa-solid fa-check"></i>'
                : 'Next step <i class="fa-solid fa-arrow-right"></i>';

        const completeButton = document.getElementById(
            "cooking-complete-step"
        );

        const completed = completedSteps.has(currentStep);

        completeButton.classList.toggle("is-completed", completed);

        completeButton.innerHTML = completed
            ? '<i class="fa-solid fa-check"></i> Completed'
            : '<i class="fa-solid fa-check"></i> Mark as complete';

        updateProgress();
    }

    function showFinishScreen() {
        document.getElementById("cooking-main-content").hidden = true;
        document.getElementById("cooking-finish-screen").hidden = false;

        document.getElementById("cooking-progress-fill").style.width = "100%";
        document.getElementById("cooking-progress-text").textContent =
            "100% completed";

        document.getElementById("cooking-progress-track")
            .setAttribute("aria-valuenow", 100);

        document.getElementById("cooking-completed-count").textContent =
            completedSteps.size;

        document.getElementById("cooking-total-count").textContent =
            cookingSteps.length;
    }

    function closeCookingMode() {
        if (!overlay) return;

        overlay.remove();
        overlay = null;

        document.body.style.overflow = previousBodyOverflow;
    }

    function bindEvents() {
        document.getElementById("cooking-close")
            .addEventListener("click", closeCookingMode);

        overlay.addEventListener("click", event => {
            if (event.target === overlay) closeCookingMode();
        });

        document.getElementById("cooking-previous")
            .addEventListener("click", () => {
                if (currentStep > 0) {
                    currentStep--;
                    updateStep();
                }
            });

        document.getElementById("cooking-next")
            .addEventListener("click", () => {
                completedSteps.add(currentStep);

                if (currentStep < cookingSteps.length - 1) {
                    currentStep++;
                    updateStep();
                } else {
                    showFinishScreen();
                }
            });

        document.getElementById("cooking-complete-step")
            .addEventListener("click", () => {
                if (completedSteps.has(currentStep)) {
                    completedSteps.delete(currentStep);
                } else {
                    completedSteps.add(currentStep);
                }

                updateStep();
            });

        document.getElementById("cooking-finish-close")
            .addEventListener("click", closeCookingMode);

        document.getElementById("cooking-restart")
            .addEventListener("click", () => {
                closeCookingMode();
                startCookingMode();
            });

        if (!keyboardListenerAdded) {
            document.addEventListener("keydown", event => {
                if (event.key === "Escape" && overlay) {
                    closeCookingMode();
                }
            });

            keyboardListenerAdded = true;
        }
    }

    function startCookingMode() {
        cookingSteps = extractInstructions();
        ingredients = extractIngredients();

        if (!cookingSteps.length) {
            alert(
                "I couldn't find the recipe instructions. Please make sure the recipe has an Instructions section with numbered steps."
            );
            return;
        }

        currentStep = 0;
        completedSteps = new Set();
        completedIngredients = new Set();

        if (overlay) closeCookingMode();

        previousBodyOverflow = document.body.style.overflow;

        overlay = createOverlay();

        document.body.style.overflow = "hidden";

        renderIngredients();
        updateStep();
        bindEvents();

        if (window.gsap) {
            window.gsap.fromTo(
                overlay.querySelector(".cooking-mode-panel"),
                { opacity: 0, y: 20, scale: 0.98 },
                {
                    opacity: 1,
                    y: 0,
                    scale: 1,
                    duration: 0.35,
                    ease: "power2.out"
                }
            );
        }
    }

    const observer = new MutationObserver(addCookingButton);

    observer.observe(result, {
        childList: true,
        subtree: true
    });

    addCookingButton();

    window.startCookingMode = startCookingMode;
})();
