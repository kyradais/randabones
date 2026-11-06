const needAnimate = () => S.mode === 'animate' || (toast('Switch to Animate mode to edit keys'), false);
const needSetup = what => S.mode === 'setup' || (toast('Switch to Setup mode to ' + what), false);

