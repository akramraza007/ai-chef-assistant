
(() => {
  "use strict";

  const $ = (selector, parent = document) => parent.querySelector(selector);
  const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];

  const form = $("#recipe-form");
  const ingredientInput = $("#ingredient-input");
  const addIngredientButton = $("#add-ingredient");
  const ingredientChips = $("#ingredient-chips");
  const ingredientsField = $("#ingredients");

  const imageInput = $("#image");
  const uploadCard = $("#upload-card");
  const uploadContent = $("#upload-content");
  const previewWrapper = $("#preview-wrapper");
  const preview = $("#preview");
  const uploadTitle = $("#upload-title");
  const uploadHelp = $("#upload-help");
  const removeImageButton = $("#remove-image");
  const uploadError = $("#upload-error");

  const submitButton = $("#submit-button");
  const buttonText = $("#button-text");
  const resultSection = $("#result-section");
  const result = $("#result");
  const copyButton = $("#copy-button");
  const toast = $("#toast");

  const hasGsap = typeof window.gsap !== "undefined";

  let ingredients = [];
  let selectedImage = null;
  let busy = false;
  let toastTimeout = null;
  let previewReader = null;

  // Notifications
  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimeout);

    toastTimeout = setTimeout(() => {
      toast.classList.remove("show");
    }, 2600);
  }

  // Ingredients
  function updateIngredientsField() {
    ingredientsField.value = ingredients.join(", ");
  }

  function renderIngredients() {
    ingredientChips.innerHTML = "";

    ingredients.forEach((ingredient, index) => {
      const chip = document.createElement("span");
      chip.className = "ingredient-chip";

      const name = document.createElement("span");
      name.textContent = ingredient;

      const removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.textContent = "×";
      removeButton.setAttribute("aria-label", `Remove ${ingredient}`);

      removeButton.addEventListener("click", () => {
        ingredients.splice(index, 1);
        renderIngredients();
      });

      chip.append(name, removeButton);
      ingredientChips.appendChild(chip);
    });

    updateIngredientsField();

    if (hasGsap && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.fromTo(
        $$(".ingredient-chip", ingredientChips),
        { opacity: 0, y: 8 },
        { opacity: 1, y: 0, duration: 0.25, stagger: 0.04 }
      );
    }
  }

  function addIngredient() {
    const value = ingredientInput.value.trim().replace(/\s+/g, " ");

    if (!value) {
      showToast("Enter an ingredient first.");
      ingredientInput.focus();
      return;
    }

    if (ingredients.some(item => item.toLowerCase() === value.toLowerCase())) {
      showToast("That ingredient is already added.");
      ingredientInput.value = "";
      return;
    }

    ingredients.push(value);
    ingredientInput.value = "";

    renderIngredients();
    ingredientInput.focus();
  }

  addIngredientButton.addEventListener("click", addIngredient);

  ingredientInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      addIngredient();
    }
  });

  // Image preview
  function clearImage() {
    selectedImage = null;
    imageInput.value = "";

    if (previewReader) {
      previewReader.onload = null;
      previewReader.onerror = null;
      previewReader = null;
    }

    preview.removeAttribute("src");
    previewWrapper.hidden = true;
    uploadContent.hidden = false;
    uploadError.hidden = true;
  }

  function setImage(file) {
    uploadError.hidden = true;

    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      uploadError.textContent = "Please choose a JPG, PNG or WEBP image.";
      uploadError.hidden = false;
      imageInput.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      uploadError.textContent = "Your image must be smaller than 10 MB.";
      uploadError.hidden = false;
      imageInput.value = "";
      return;
    }

    selectedImage = file;

    if (previewReader) {
      previewReader.onload = null;
      previewReader.onerror = null;
    }

    const reader = new FileReader();
    previewReader = reader;

    reader.onload = () => {
      if (selectedImage !== file) return;

      preview.src = reader.result;
      uploadTitle.textContent = file.name;
      uploadHelp.textContent = `${(file.size / 1024 / 1024).toFixed(2)} MB`;

      uploadContent.hidden = true;
      previewWrapper.hidden = false;

      if (hasGsap && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.fromTo(
          previewWrapper,
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: 0.35, ease: "power2.out" }
        );
      }
    };

    reader.onerror = () => {
      if (selectedImage !== file) return;

      selectedImage = null;
      imageInput.value = "";
      uploadError.textContent = "Unable to preview this image. Please try another.";
      uploadError.hidden = false;
    };

    reader.readAsDataURL(file);
  }

  imageInput.addEventListener("change", () => {
    setImage(imageInput.files[0]);
  });

  removeImageButton.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    clearImage();
  });

  // Drag and drop
  ["dragenter", "dragover"].forEach(type => {
    uploadCard.addEventListener(type, event => {
      event.preventDefault();
      uploadCard.classList.add("dragging");
    });
  });

  ["dragleave", "drop"].forEach(type => {
    uploadCard.addEventListener(type, event => {
      event.preventDefault();
      uploadCard.classList.remove("dragging");
    });
  });

  uploadCard.addEventListener("drop", event => {
    setImage(event.dataTransfer.files[0]);
  });

  // Form validation
  function validateNumber(input, min, max, label) {
    const value = Number(input.value);

    if (!input.value.trim() || !Number.isInteger(value) || value < min || value > max) {
      showToast(`${label} must be between ${min} and ${max}.`);
      input.focus();
      return false;
    }

    return true;
  }

  function validateForm() {
    if (ingredients.length === 0 && !selectedImage) {
      showToast("Add ingredients or upload a photo first.");
      ingredientInput.focus();
      return false;
    }

    if (!validateNumber($("#cooking_time"), 5, 240, "Cooking time")) {
      return false;
    }

    if (!validateNumber($("#servings"), 1, 20, "Servings")) {
      return false;
    }

    return true;
  }

  // Loading state
  function setLoading(loading) {
    busy = loading;
    submitButton.disabled = loading;
    buttonText.textContent = loading
      ? "Finding something delicious..."
      : "Find my recipe";
  }

  // Add print button
  function createPrintButton() {
    let printButton = $("#print-button");

    if (printButton) return printButton;

    printButton = document.createElement("button");
    printButton.type = "button";
    printButton.id = "print-button";
    printButton.className = "copy-button";
    printButton.textContent = "Print recipe";

    copyButton.insertAdjacentElement("afterend", printButton);

    printButton.addEventListener("click", () => {
      window.print();
    });

    return printButton;
  }

  // Enhance recipe ingredients with checkboxes
  function enhanceIngredients() {
    const headings = $$("h2, h3", result);

    const ingredientHeading = headings.find(heading =>
      heading.textContent.trim().toLowerCase().includes("ingredients")
    );

    if (!ingredientHeading) return;

    let list = ingredientHeading.nextElementSibling;

    while (list && !["UL", "OL"].includes(list.tagName)) {
      list = list.nextElementSibling;
    }

    if (!list) return;

    list.classList.add("ingredient-checklist");

    $$("li", list).forEach(item => {
      if (item.querySelector("input[type='checkbox']")) return;

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "recipe-ingredient-check";

      const text = document.createElement("span");
      text.className = "ingredient-text";

      while (item.firstChild) {
        text.appendChild(item.firstChild);
      }

      item.append(checkbox, text);

      checkbox.addEventListener("change", () => {
        item.classList.toggle("checked", checkbox.checked);
      });
    });
  }

  // Make recipe output easier to use
  function enhanceRecipe() {
    enhanceIngredients();
    createPrintButton();

    result.classList.add("recipe-enhanced");

    const headings = $$("h1, h2, h3", result);

    headings.forEach(heading => {
      if (heading.tagName === "H2") {
        heading.classList.add("recipe-section-heading");
      }
    });
  }

  // Recipe rendering
  function renderResult(content) {
    const raw = typeof content === "string"
      ? content
      : JSON.stringify(content, null, 2);

    if (window.marked && window.DOMPurify) {
      const html = marked.parse(raw, { breaks: true });
      result.innerHTML = DOMPurify.sanitize(html);
    } else {
      result.textContent = raw;
    }

    enhanceRecipe();

    resultSection.hidden = false;

    if (hasGsap && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.fromTo(
        result,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.6, ease: "power2.out" }
      );
    }

    resultSection.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  function renderError(message) {
    resultSection.hidden = false;
    result.innerHTML = "";

    const heading = document.createElement("h3");
    heading.textContent = "We hit a small snag.";

    const paragraph = document.createElement("p");
    paragraph.textContent = message;

    result.append(heading, paragraph);

    resultSection.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  // Generate recipe
  form.addEventListener("submit", async event => {
    event.preventDefault();

    if (busy || !validateForm()) return;

    const formData = new FormData();

    formData.append("ingredients", ingredients.join(", "));
    formData.append("diet", $("#diet").value);
    formData.append("meal_type", $("#meal_type").value);
    formData.append("skill_level", $("#skill_level").value);
    formData.append("cooking_time", $("#cooking_time").value);
    formData.append("servings", $("#servings").value);
    formData.append("custom_notes", $("#custom_notes").value.trim());

    if (selectedImage) {
      formData.append("image", selectedImage);
    }

    setLoading(true);

    resultSection.hidden = false;
    result.innerHTML = `
      <h3>Let's see what we can make.</h3>
      <p>Looking through your ingredients and finding a good recipe. This may take a moment.</p>
    `;

    resultSection.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

    try {
      const response = await fetch("/api/recipes", {
        method: "POST",
        body: formData
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(payload.detail || `Request failed with status ${response.status}.`);
      }

      if (!payload.result) {
        throw new Error("The kitchen returned an empty response.");
      }

      renderResult(payload.result);
      showToast("Your recipe is ready!");

    } catch (error) {
      renderError(error.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  });

  // Copy recipe
  copyButton.addEventListener("click", async () => {
    if (!result.textContent.trim()) return;

    try {
      await navigator.clipboard.writeText(result.innerText);
      showToast("Recipe copied to clipboard.");
    } catch {
      showToast("Unable to copy. Please select the recipe manually.");
    }
  });

  // Back to top
  const backToTop = $("#back-to-top");

  if (backToTop) {
    backToTop.addEventListener("click", event => {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // GSAP animations
  function initializeAnimations() {
    if (!hasGsap || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    if (window.ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
    }

    const intro = gsap.timeline({
      defaults: { ease: "power2.out" }
    });

    intro
      .from(".navbar", {
        opacity: 0,
        y: -12,
        duration: 0.6
      })
      .from(".hero-copy > *", {
        opacity: 0,
        y: 20,
        duration: 0.7,
        stagger: 0.1
      }, "-=0.25")
      .from(".hero-image", {
        opacity: 0,
        y: 25,
        duration: 0.8
      }, "-=0.5");

    if (window.ScrollTrigger) {
      gsap.from(".recipe-builder", {
        opacity: 0,
        y: 30,
        duration: 0.7,
        scrollTrigger: {
          trigger: ".recipe-builder",
          start: "top 85%",
          once: true
        }
      });

      gsap.from(".footer", {
        opacity: 0,
        y: 20,
        duration: 0.7,
        scrollTrigger: {
          trigger: ".footer",
          start: "top 95%",
          once: true
        }
      });
    }
  }

  initializeAnimations();
})();
