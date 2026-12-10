(function () {
	"use strict";

	var tools = document.querySelector("[data-reading-tools]");
	var readAloud = document.querySelector("[data-read-aloud]");
	var settings = document.querySelector("[data-speech-settings]");
	var focusToggle = document.querySelector("[data-focus-toggle]");

	if (!tools || !readAloud || !settings || !focusToggle) return;

	tools.hidden = false;

	focusToggle.addEventListener("click", function () {
		var isFocused = document.body.classList.toggle("focus-reading");
		var label = isFocused ? "Exit focus mode" : "Focus mode";
		focusToggle.setAttribute("aria-pressed", String(isFocused));
		focusToggle.setAttribute("aria-label", label);
		focusToggle.title = label;
	});

	var speech = window.speechSynthesis;
	var Utterance = window.SpeechSynthesisUtterance;
	var playbackControls = readAloud.querySelector("[data-playback-controls]");
	var status = readAloud.querySelector("[data-speech-status]");

	function setStatus(message) {
		status.textContent = message;
		status.hidden = !message;
	}

	if (!speech || typeof Utterance !== "function") {
		readAloud.hidden = false;
		playbackControls.hidden = true;
		settings.hidden = true;
		setStatus("Read aloud isn't available in this browser. Try your browser or device's built-in reading feature.");
		return;
	}

	readAloud.hidden = false;

	var playButton = readAloud.querySelector("[data-speech-play]");
	var pauseButton = readAloud.querySelector("[data-speech-pause]");
	var resumeButton = readAloud.querySelector("[data-speech-resume]");
	var stopButton = readAloud.querySelector("[data-speech-stop]");
	var voiceSelect = settings.querySelector("[data-speech-voice]");
	var rateSelect = settings.querySelector("[data-speech-rate]");
	var voices = [];
	var savedVoiceURI = "";
	var generation = 0;
	var isReading = false;
	var preferencesKey = "antinode-reader-preferences";

	function loadPreferences() {
		try {
			var storedPreferences = window.localStorage.getItem(preferencesKey);
			if (!storedPreferences) return;

			var preferences = JSON.parse(storedPreferences);
			if (!preferences || typeof preferences !== "object" || Array.isArray(preferences)) {
				throw new Error("Saved reading preferences are invalid.");
			}

			if (typeof preferences.voiceURI === "string") {
				savedVoiceURI = preferences.voiceURI;
			}
			if (typeof preferences.rate === "string") {
				for (var i = 0; i < rateSelect.options.length; i += 1) {
					if (rateSelect.options[i].value === preferences.rate) {
						rateSelect.value = preferences.rate;
						break;
					}
				}
			}
		} catch (error) {
			setStatus("Saved listening preferences couldn't be loaded; using defaults.");
		}
	}

	function savePreferences() {
		try {
			window.localStorage.setItem(preferencesKey, JSON.stringify({
				voiceURI: savedVoiceURI,
				rate: rateSelect.value
			}));
		} catch (error) {
			setStatus("Your browser couldn't save listening preferences.");
		}
	}

	function populateVoices() {
		var selectedVoice = voiceSelect.value !== "" ? voices[Number(voiceSelect.value)] : null;
		var selectedVoiceURI = selectedVoice ? selectedVoice.voiceURI : savedVoiceURI;
		voices = typeof speech.getVoices === "function" ? speech.getVoices() : [];
		voiceSelect.textContent = "";

		var defaultOption = document.createElement("option");
		defaultOption.value = "";
		defaultOption.textContent = "Browser default";
		voiceSelect.appendChild(defaultOption);

		voices.forEach(function (voice, index) {
			var option = document.createElement("option");
			option.value = String(index);
			option.textContent = voice.name + (voice.lang ? " (" + voice.lang + ")" : "");
			voiceSelect.appendChild(option);
			if (selectedVoiceURI && voice.voiceURI === selectedVoiceURI) {
				voiceSelect.value = String(index);
			}
		});

		voiceSelect.disabled = voices.length === 0;
	}

	loadPreferences();
	populateVoices();
	voiceSelect.addEventListener("change", function () {
		var selectedVoice = voiceSelect.value !== "" ? voices[Number(voiceSelect.value)] : null;
		savedVoiceURI = selectedVoice ? selectedVoice.voiceURI : "";
		savePreferences();
	});
	rateSelect.addEventListener("change", savePreferences);
	if (typeof speech.addEventListener === "function") {
		speech.addEventListener("voiceschanged", populateVoices);
	} else {
		speech.onvoiceschanged = populateVoices;
	}

	var settingsSummary = settings.querySelector("summary");
	document.addEventListener("click", function (event) {
		if (!settings.contains(event.target)) settings.open = false;
	});
	document.addEventListener("keydown", function (event) {
		if (event.key === "Escape" && settings.open) {
			settings.open = false;
			settingsSummary.focus();
		}
	});

	function setPlaybackState(state, message) {
		playButton.hidden = state !== "idle";
		pauseButton.hidden = state !== "playing";
		resumeButton.hidden = state !== "paused";
		stopButton.hidden = state === "idle";
		isReading = state !== "idle";
		setStatus(message);
	}

	function getArticleText() {
		var articleBody = document.querySelector("[data-pagefind-body]");
		if (!articleBody) return "";

		var copy = articleBody.cloneNode(true);
		copy.querySelectorAll("pre, .code-block, .code-copy, button, script, style, [hidden], [aria-hidden='true']").forEach(function (element) {
			element.remove();
		});
		return (copy.innerText || copy.textContent || "").replace(/\s+/g, " ").trim();
	}

	function splitText(text) {
		var words = text.split(/\s+/);
		var chunks = [];
		var chunk = "";

		words.forEach(function (word) {
			if (chunk && chunk.length + word.length + 1 > 2000) {
				chunks.push(chunk);
				chunk = "";
			}
			chunk = chunk ? chunk + " " + word : word;
		});

		if (chunk) chunks.push(chunk);
		return chunks;
	}

	function startReading() {
		var chunks = splitText(getArticleText());
		if (!chunks.length) {
			setStatus("There is no article text available to read.");
			return;
		}

		generation += 1;
		var currentGeneration = generation;
		speech.cancel();
		setPlaybackState("playing", "Reading article aloud.");

		chunks.forEach(function (chunk, index) {
			if (currentGeneration !== generation) return;
			var utterance = new Utterance(chunk);
			utterance.lang = document.documentElement.lang || navigator.language || "en";
			var selectedVoice = voiceSelect.value !== "" ? voices[Number(voiceSelect.value)] : null;
			var rate = Number(rateSelect.value);
			if (selectedVoice) utterance.voice = selectedVoice;
			utterance.rate = isFinite(rate) && rate > 0 ? rate : 1;
			utterance.onerror = function () {
				if (currentGeneration !== generation) return;
				generation += 1;
				speech.cancel();
				setPlaybackState("idle", "Read aloud was interrupted. Select Listen to try again.");
			};
			if (index === chunks.length - 1) {
				utterance.onend = function () {
					if (currentGeneration === generation) {
						setPlaybackState("idle", "Finished reading the article.");
					}
				};
			}

			try {
				speech.speak(utterance);
			} catch (error) {
				if (currentGeneration !== generation) return;
				generation += 1;
				speech.cancel();
				setPlaybackState("idle", "Read aloud couldn't start. Try again or use your browser's built-in reading feature.");
			}
		});
	}

	function stopReading(message) {
		generation += 1;
		speech.cancel();
		setPlaybackState("idle", message || "");
	}

	playButton.addEventListener("click", startReading);
	pauseButton.addEventListener("click", function () {
		speech.pause();
		setPlaybackState("paused", "Reading paused.");
	});
	resumeButton.addEventListener("click", function () {
		speech.resume();
		setPlaybackState("playing", "Reading article aloud.");
	});
	stopButton.addEventListener("click", function () {
		stopReading("Reading stopped.");
	});
	window.addEventListener("pagehide", function () {
		if (isReading) stopReading();
	});
})();
