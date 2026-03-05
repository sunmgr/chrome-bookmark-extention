(() => {
  let youtubeLeftControls, youtubePlayer;
  let currentVideo = "";

  const getTime = (t) => {
    var date = new Date(0);
    date.setSeconds(t);
    return date.toISOString().substr(11, 8);
  };

  const fetchBookmarks = () => {
    return new Promise((resolve) => {
      chrome.storage.sync.get([currentVideo], (obj) => {
        resolve(obj[currentVideo] ? JSON.parse(obj[currentVideo]) : []);
      });
    });
  };

  const addNewBookmarkEventHandler = async () => {
    const currentTime = youtubePlayer.currentTime;
    const newBookmark = {
      time: currentTime,
      desc: "Bookmark at " + getTime(currentTime),
    };

    const currentVideoBookmarks = await fetchBookmarks();

    chrome.storage.sync.set({
      [currentVideo]: JSON.stringify(
        [...currentVideoBookmarks, newBookmark].sort((a, b) => a.time - b.time)
      ),
    });
  };

  const newVideoLoaded = async () => {
    const bookmarkBtnExists = document.getElementsByClassName("bookmark-btn")[0];

    if (!bookmarkBtnExists) {
      const bookmarkBtn = document.createElement("img");

      bookmarkBtn.src = chrome.runtime.getURL("assets/bookmark.png");
      bookmarkBtn.className = "ytp-button " + "bookmark-btn";
      bookmarkBtn.title = "Click to bookmark current timestamp";

      youtubeLeftControls = document.getElementsByClassName("ytp-left-controls")[0];
      youtubePlayer = document.getElementsByClassName("video-stream")[0];

      if (youtubeLeftControls && youtubePlayer) {
        youtubeLeftControls.appendChild(bookmarkBtn);
        bookmarkBtn.addEventListener("click", addNewBookmarkEventHandler);
      } else {
        setTimeout(newVideoLoaded, 500);
      }
    }
  };

  chrome.runtime.onMessage.addListener((obj, sender, response) => {
    const { type, videoId, value } = obj;

    if (type === "NEW") {
      currentVideo = videoId;
      newVideoLoaded();
    } else if (type === "PLAY") {
      if (youtubePlayer) youtubePlayer.currentTime = value;
    } else if (type === "DELETE") {
      // Handle async deletion
      (async () => {
        const currentBookmarks = await fetchBookmarks();
        // Use loose inequality (!=) because value from HTML is a string
        const filteredBookmarks = currentBookmarks.filter((b) => b.time != value);

        chrome.storage.sync.set({
          [currentVideo]: JSON.stringify(filteredBookmarks)
        }, () => {
          // Send updated list back to popup to refresh UI
          response(filteredBookmarks);
        });
      })();

      return true; // Keep message channel open for async response
    }
  });

  const urlParameters = new URLSearchParams(window.location.search);
  currentVideo = urlParameters.get("v");
  newVideoLoaded();
})();