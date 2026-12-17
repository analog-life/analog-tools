// Keep translated credits and privacy copy in each tool's language system.
(() => {
  const footer = document.querySelector(".tool-info");
  const icon = path => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
  footer.querySelector(".tool-credit").insertAdjacentHTML("afterbegin", icon("M7 6l-6 6 6 6m10-12 6 6-6 6M14 3l-4 18"));
  footer.querySelector(".tool-privacy").insertAdjacentHTML("afterbegin", icon("M12 2l9 4v5q0 7-9 11-9-4-9-11V6z M8 12l3 3 5-6"));
  footer.insertAdjacentHTML("beforeend", `
    <div>© 2026 Analog Life
      <span class="beian">
        <span class="beian-sep">·</span>
        <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener">鲁ICP备2022011627号-1</a>
        <span class="beian-sep">·</span>
        <a href="https://www.beian.gov.cn/portal/registerSystemInfo?recordcode=61010302000906" target="_blank" rel="noopener">陕公网安备61010302000906号</a>
      </span>
    </div>`);
})();
