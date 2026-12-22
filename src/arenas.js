// Light entries give color, position and intensity. Hemisphere uses two colors.
export const arenas = {
  cathedral: {
    name:'Cathedral', image:'./assets/backgrounds/arena_bg.png',
    key:[0x8acbff,[3.8,6.4,-4.6],3.85], fill:[0xffe8dd,[-1,2.4,5],1.85],
    sky:[0xc0dcff,0x9c7a72,1.12], span:.91, crop:2.334, brightness:.78, exposure:1, bloom:.38,
    fog:[.13,.25,.4,.37], floor:'wet', props:'braziers', particles:'embers',
    lightning:true, heat:0, ambient:'wind', music:1
  },
  volcano: {
    name:'Volcano Temple', image:'./assets/backgrounds/arena_volcano_day.png',
    key:[0xffe1ad,[-5.2,7,3],4.35], fill:[0xff6a20,[1,-.65,-3],2.85],
    sky:[0xc6e3ff,0xe9a378,1.94], span:.95, crop:1.93, brightness:1.04, exposure:1.06, bloom:.21,
    fog:[.88,.36,.13,.19], floor:'basalt', props:'ruins', particles:'ash',
    lightning:false, heat:.0024, ambient:'rumble', music:1.09
  }
};
