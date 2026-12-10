/* Magic Planner build: 31 */
/* A second entry point to the existing, account-scoped student balance panel. */
(function(root){
  'use strict';
  function initScheduleStudents(){
    const add=document.getElementById('plannerScheduleAdd');if(!add)return null;
    const existing=document.getElementById('plannerScheduleStudentBalance');if(existing)return existing;
    let actions=add.closest('.schedule-students-actions');
    if(!actions){actions=document.createElement('div');actions.className='schedule-students-actions';add.before(actions);actions.append(add);}
    const button=document.createElement('button');button.id='plannerScheduleStudentBalance';button.type='button';button.className='btn secondary';button.textContent='Баланс учеников';button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','cabinetFloating');
    button.onclick=()=>openCabinetFloating('students');
    actions.append(button);return button;
  }
  root.initScheduleStudents=initScheduleStudents;root.InitScheduleStudents=initScheduleStudents;
})(globalThis);
