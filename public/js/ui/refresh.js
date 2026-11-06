function refreshUI() {
  drawTree(); drawAnims(); drawSkins(); drawEvents(); drawImages();
  if (typeof drawDeckDrawOrder === 'function') drawDeckDrawOrder();
  syncProps(); syncSlotProps(); drawTimeline();
  if (typeof updateMeshPanel === 'function') updateMeshPanel();
  draw();
}
function refresh() { syncPose(); refreshUI(); }

