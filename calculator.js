(() => {
  "use strict";

  const calculator = document.getElementById("poolCalculator");
  if (!calculator) return;

  let selections = {};
  let currentStep = 1;

  const calculatorSteps = Array.from(calculator.querySelectorAll(".calculator-step"));
  const calculatorOptions = calculator.querySelectorAll(".calculator-option");
  const progressLabel = document.getElementById("calcProgressLabel");
  const progressFill = document.getElementById("calcProgressFill");
  const quoteLink = document.getElementById("calculatorQuoteLink");

  const typeLabels = {
    "above-ground": "Above-ground pool",
    "in-ground-vinyl": "In-ground vinyl liner pool",
    "in-ground-fiberglass": "In-ground Imagine Fiberglass pool",
    spa: "Hot tub / spa",
  };

  const projectMap = {
    "above-ground": "Above ground pool",
    "in-ground-vinyl": "In-ground pool",
    "in-ground-fiberglass": "In-ground pool",
    spa: "Hot tub / spa",
  };

  const sizeLabels = {
    small: "Small",
    medium: "Medium",
    large: "Large",
  };

  const featureLabels = {
    basic: "basic",
    mid: "mid-level",
    premium: "premium",
  };

  const timelineLabels = {
    spring: "Spring (March-May)",
    summer: "Summer (June-August)",
    fall: "Fall (September-November)",
    planning: "Just planning",
  };

  const updateProgress = (stepKey) => {
    if (!progressLabel || !progressFill) return;
    if (stepKey === "result") {
      progressLabel.textContent = "Estimate Ready";
      progressFill.style.width = "100%";
      return;
    }
    const n = Number(stepKey) || 1;
    progressLabel.textContent = `Step ${n} of 4`;
    progressFill.style.width = `${(n / 4) * 100}%`;
  };

  const setActiveStep = (stepKey) => {
    updateProgress(stepKey);
    calculatorSteps.forEach((step) => {
      step.classList.toggle("active", step.dataset.step === String(stepKey));
    });

    // Finish hiding the old step before focus can scroll to the new one.
    const activeStep = calculator.querySelector(".calculator-step.active");
    const firstOption = activeStep?.querySelector(".calculator-option");
    if (firstOption) {
      firstOption.focus();
    } else {
      const heading = activeStep?.querySelector("h3, h2");
      heading?.setAttribute("tabindex", "-1");
      heading?.focus();
    }
  };

  const calculateResult = () => {
    const baseCostRange = selections.step1?.cost?.split("-") || ["0", "0"];
    let lowEstimate = Number.parseInt(baseCostRange[0], 10);
    let highEstimate = Number.parseInt(baseCostRange[1], 10);

    const multiplier = selections.step2?.multiplier || 1;
    lowEstimate = Math.round(lowEstimate * multiplier);
    highEstimate = Math.round(highEstimate * multiplier);

    const additionLow = selections.step3?.additionLow ?? 0;
    const additionHigh = selections.step3?.additionHigh ?? additionLow;
    lowEstimate += additionLow;
    highEstimate += additionHigh;

    const rangeText = `$${lowEstimate.toLocaleString()} - $${highEstimate.toLocaleString()}`;
    const summaryText = `${sizeLabels[selections.step2?.value] || ""} ${typeLabels[selections.step1?.value] || ""} with ${featureLabels[selections.step3?.value] || ""} features`.trim();
    const timelineText = timelineLabels[selections.step4?.value] || "";

    const resultEl = document.getElementById("calculatorResult");
    resultEl.textContent = rangeText;

    const detailsEl = document.getElementById("calculatorDetails");
    detailsEl.textContent = timelineText ? `${summaryText} · Target: ${timelineText}` : summaryText;

    if (quoteLink) {
      const params = new URLSearchParams();
      const mappedProject = projectMap[selections.step1?.value];
      if (mappedProject) params.set("project", mappedProject);
      params.set(
        "note",
        `Pool Cost Calculator estimate: ${rangeText} (${summaryText}${timelineText ? `, Timeline: ${timelineText}` : ""}).`
      );
      quoteLink.href = `contact.html?${params.toString()}`;
    }

    setActiveStep("result");
  };

  const nextStep = () => {
    currentStep += 1;
    if (currentStep === 5) {
      calculateResult();
      return;
    }
    setActiveStep(currentStep);
  };

  const previousStep = () => {
    currentStep = Math.max(1, currentStep - 1);
    setActiveStep(currentStep);
  };

  const resetCalculator = () => {
    selections = {};
    currentStep = 1;
    calculatorOptions.forEach((option) => option.classList.remove("selected"));
    setActiveStep(1);
  };

  // The second click can land on a different control, even Back or Get a Free Quote.
  calculator.addEventListener("click", (event) => {
    if (event.detail <= 1 || !event.target.closest(".calculator-option, button, a")) return;
    event.preventDefault();
    event.stopPropagation();
  }, { capture: true });

  calculatorOptions.forEach((option) => {
    const handleSelect = () => {
      const step = option.closest(".calculator-step.active");
      const stepNum = step?.dataset.step;
      if (!stepNum) return;

      step.querySelectorAll(".calculator-option").forEach((card) => card.classList.remove("selected"));
      option.classList.add("selected");

      selections[`step${stepNum}`] = {
        value: option.dataset.value,
        cost: option.dataset.cost,
        multiplier: Number.parseFloat(option.dataset.multiplier) || 1,
        additionLow: Number.parseInt(option.dataset.additionLow || option.dataset.addition || "0", 10),
        additionHigh: Number.parseInt(option.dataset.additionHigh || option.dataset.additionLow || option.dataset.addition || "0", 10),
      };

      nextStep();
    };

    option.addEventListener("click", handleSelect);
    option.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (!e.repeat) handleSelect();
      }
    });
  });

  calculator.querySelectorAll("[data-calculator-back]").forEach((button) => {
    button.addEventListener("click", previousStep);
  });

  calculator.querySelectorAll("[data-calculator-reset]").forEach((button) => {
    button.addEventListener("click", resetCalculator);
  });

  updateProgress(1);
})();
