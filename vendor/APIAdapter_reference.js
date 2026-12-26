//constructor for APIAdapter class
function APIAdapter() {
	//core methods
	this.LMSInitialize = LMSInitialize;
	this.LMSFinish = LMSFinish;
	this.LMSSetValue = LMSSetValue;
	this.LMSCommit = LMSCommit;
	this.LMSGetValue = LMSGetValue;
	this.LMSGetLastError = LMSGetLastError;
	this.LMSGetErrorString = LMSGetErrorString;
	this.LMSGetDiagnostic = LMSGetDiagnostic;
	//utility methods
	this.initCourse = initCourse;
	this.checkFinish = checkFinish;
	this.sendRefresh = sendRefresh;
	this.startDebug = startDebug;
	this.logReady = logReady;
	this.doLog = doLog;
	this.convertStatus = convertStatus;
	this.convertStatusToString = convertStatusToString;
	this.convertInteractionTypeToId = convertInteractionTypeToId;
	this.convertInteractionTypeFromId = convertInteractionTypeFromId;	
	this.isStatusComplete = isStatusComplete;
	this.commitData = commitData;
	this.commitTime = commitTime;
	//this.GetXmlHttpObject = GetXmlHttpObject;
	this.handleResults = handleResults;
	this.handleResultsStatusRefresh = handleResultsStatusRefresh;
	this.handleResultsScoreRefresh = handleResultsScoreRefresh;
	this.printAPI = printAPI;
	this.getLBAPI = getLBAPI;
	this.getLastAPI = getLastAPI;
	
	//properties
	this.CMIExit;
	this.CMIEntry;
	this.credit = "";
	this.scoreMin;
	this.scoreMax;
	this.masteryScore;
	this.score = "";
	this.bookmark = "";
	this.suspend_data = "";
	this.sname = "";
	this.uid = "";
	this.cid;
	this.lessonMode = null;
	this.status;
	this.last_error_code; // last error thrown at run time
	this.objective_count = 0;
	this.objective_data = new Array();
	this.regExpObjectives = new RegExp("^cmi.objectives\.[0-9]+");
	this.interaction_count = 0;
	this.interaction_data = new Array();
	this.regExpInteractions = new RegExp("^cmi.interactions\.[0-9]+");			
	this.api_version = "";
	this.launchData = "";
	this.elapsedTime = "";
	this.totalTime = "";
	this.grade = "";
	this.attemptIncrement = 1;
	this.isNew = "false";
	this.sessionNumber = 1;
	this.localeFK = 1;
	this.localeCourseId;
	this.isSession;
	
	this.APIs = new Array();
	this.openAPIs = 0;
	this.lastAPIId = null;
	this.APIList = "";
	this.xmlHttp = null;
	this.winOpener = window;
	this.newLMSWin = null;
	this.applicationbase = applicationbase;
	this.commitPage = applicationbase + "/logicTrak/course_commit.jsp";
	this.dbWin = null;
	this.debug = false;
	this.debugCue = "";
	this.course_type = "";
	this.communication_state = "not initialized" // AICC and SCORM communication state
	this.unsavedChangesExist = false;
	this.LMSFinishCalled = false;
	this.finished = "true";
	this.statusChange = 0;
	this.scoreChanged = false;
	this.lastStatus = "";
	this.statusInt = new Array(); //holds status ids for current course type - populated by track.jsp
	this.statusString = new Array(); //holds status strings for current course type - populated by track.jsp
	this.interactionTypeId = new Array(); //holds the interaction typeId - populated by track.jsp
	this.interactionType= new Array(); //holds the interaction type - populated by track.jsp
	this.statusComplete = new Array(); //holds completion indicator for current course type (0=not complete, 1=complete) - populated by track.jsp
	this.preventCompletionRetraction = false; //config setting to determine if should prevent reverting a status to incomplete when already complete - set in track.jsp
	this.forceLMSFinish = false; //config setting to determine if should call LMSFinish if the player window is closed before LMSFinish is called by the course - set in track.jsp
	this.commitsRunning = 0;
	this.cuedCommits = 0;
	this.unsavedTime = false;
}

function getLBAPI(n){
	if (n != null){
		this.APIs[n] = new APIAdapter();
		this.lastAPIId = n;
		return this.APIs[n];
	}else{
		return null;
	}
}

function getLastAPI(){
	if (this.lastAPIId != null){
		return this.APIs[this.lastAPIId];
	}else{
		return null;
	}
}

function LMSInitialize() {
	thisAPI = this;
	//init properties
	this.dbWin = null;
	var win = this.startDebug();
	this.last_error_code = 0; // last error thrown at run time
	this.api_version = ""; 
	this.communication_state = "not initialized" // AICC and SCORM communication state
	this.unsavedChangesExist = false;
	this.LMSFinishCalled = false;
	this.unsavedTime = false;
	this.finished = "false";
	//this.commitsRunning = 0;
	this.cuedCommits = 0;
	
	this.doLog("LMSInitialize()");

	if (this.course_type == "1" || this.course_type == "0" || this.course_type == "5") // AICC, SCORM or Scorecard course
	{
		if (this.communication_state == "terminated")
		{
			this.last_error_code = 301;
			return "false";
		}
		else if (this.communication_state == "running")
		{
			this.last_error_code = 101;
			return "false";
		}
		else if (this.communication_state == "not initialized"){
			this.communication_state = "running";
			if (API.APIList.indexOf("l"+this.cid+"l") < 0){
				API.openAPIs ++;
				API.APIList += "l" + this.cid + "l";
			}
		}
	}

	if (this.course_type == "0") //SCORM 1.2
		this.api_version = "3.4"; 
	else if (this.course_type == "1") //AICC
		this.api_version = "AICC CMI001 4.0"; 
	else 
		this.api_version = "";		

	if (this.CMIExit == "suspend")
		this.CMIEntry = "resume";
	else if (this.CMIEntry != "ab-initio")
		this.CMIEntry = "";
	
	if (this.score == null || this.score == "null")
		this.score = "";
	
	if (this.suspend_data == null || this.suspend_data == "null")
		this.suspend_data = "";

	return "true";
}

function LMSSetValue(name,value){
	//alert("name: " + name + " value: " + value)
	this.doLog("LMSSetValue(" + name + "," + value + ")");
	if (this.communication_state != "running") {
		this.last_error_code = "301";
		return "false";
	} 
	else if(name == "cmi.core.lesson_location"){
		//it is probably ok if the course passes in a number, as long as we convert it
		value = "" + value;
		if (typeof(value) == "string"){
			this.bookmark = value;
			this.last_error_code = "0";
			this.unsavedChangesExist = true;
			return "true";
		}
		else {
			this.last_error_code = "405"; //error incorrect data type
			return "false";
		}
	}
	else if(name == "cmi.core.session_time"){
		this.elapsedTime = value;
		if (value == null || value == "null" || value == ""){
			this.unsavedTime = false;
		}else{
			this.unsavedTime = true;
		}
		this.last_error_code = "0";
		this.unsavedChangesExist = true;
		return "true";
	}
	else if(name == "cmi.core.lesson_status"){
		var convert_value = this.convertStatus(value);
		if (convert_value == "error"){
			this.last_error_code = "405"; //error incorrect data type
			return "false";
		}
		//see if the course is already complete, and prevent the course from removing the completion status
		//alert("current status complete = " + isStatusComplete(parent.trackFrame.document.getElementById("Status").value));
		//alert("new status complete = " + isStatusComplete(convert_value));
		if (this.preventCompletionRetraction == true && this.isStatusComplete(this.status) && !this.isStatusComplete(convert_value)){
			return "false";
		}
		//determine if status change occured
		if(this.status != convert_value)
			this.statusChange = 1;
			
		//set status field
		this.status = convert_value;
		this.unsavedChangesExist = true;
		return "true";
	}
	else if(name == "cmi.core.score.raw"){
		floatValue = parseFloat(value);
		
		if (typeof(floatValue) == "number" && (floatValue >= 0 && floatValue <= 100)) {
			this.last_error_code = "0";
			if (this.score != floatValue)
				this.scoreChanged = true;
			this.score = floatValue;
			this.unsavedChangesExist = true;
			return "true";
		}
		else {
			this.last_error_code = "405"; //error incorrect data type
			return "false";
		}
	}
	else if(name == "cmi.suspend_data"){
		this.last_error_code = "0";
		this.suspend_data = value;
		this.unsavedChangesExist = true;
		return "true";
	}
	else if(name == "cmi.launch_data"){
		this.last_error_code = "403" //error element is read only
		return "false";
	}
	else if(name == "cmi.core.student_id"){
		this.last_error_code = "403" //error element is read only
		return "false";
	}
	else if(name == "cmi.core.student_name"){
		this.last_error_code = "403" //error element is read only
		return "false";
	}
	else if (name == "cmi.core._children"){
		this.last_error_code = "402";  //error invalid set, keyword
		return "false";
	}
	else if (name == "cmi.core.credit"){
		this.last_error_code = "403"; //error element is read only
		return "false";
	}
	else if (name == "cmi.core.entry"){
		this.last_error_code = "403"; //error element is read only
		return "false";
	}
	else if (name == "cmi.core.exit"){
		switch (value) {
			case "time-out":
				this.CMIExit = value;
				this.last_error_code = "0";
				this.unsavedChangesExist = true;
				return "true";
			case "suspend":
				this.CMIExit = value;
				this.last_error_code = "0";
				this.unsavedChangesExist = true;
				return "true";
			case "logout":
				this.CMIExit = value;
				this.last_error_code = "0";
				this.unsavedChangesExist = true;
				return "true";
			case "":
				this.CMIExit = value;
				this.last_error_code = "0";
				this.unsavedChangesExist = true;
				return "true";
			default:
				this.last_error_code = "405"; // incorrect data type
				return "false";
		}
	}
	else if (name == "cmi._version"){
		this.last_error_code = "402";  //error invalid set, keyword
		return "false";
	}
	else if (name == "cmi.core.score.min")
	{
		this.scoreMin = value;
		this.last_error_code = "0";
		this.unsavedChangesExist = true;
		return "true";
	}
	else if (name == "cmi.core.score.max")
	{
		this.scoreMax = value;
		this.last_error_code = "0";
		this.unsavedChangesExist = true;
		return "true";
	}
	else if (name == "cmi.core.lesson_mode")
	{	
		this.last_error_code = "401";
		return "false";
	}
	else if (name.match(this.regExpObjectives))
	{
		//alert(value);
		// get the number of the objective and property to set
		var objSplit = name.split(".");
		var objNumber = objSplit[2];
		var objProperty = objSplit[3];

		// create the objective if not exist yet			
		if (!this.objective_data[objNumber]) {
			this.objective_data[objNumber] = new Array(4);
			this.objective_data[objNumber][0] = "";
			this.objective_data[objNumber][1] = "";
			this.objective_data[objNumber][2] = "";
			this.objective_data[objNumber][3] = "";	
			this.objective_count++;
		}
			
		if (objProperty == "id")
		{
			if	(value.length > 256) {
				value = value.substring(0,256);
			}	
			this.objective_data[objNumber][0] = value; 
			this.last_error_code = "0";
			this.unsavedChangesExist = true;
			return "true";
		}
		else if (objProperty == "score" && objSplit[4] == "raw")
		{	
			this.objective_data[objNumber][1] = value; 
			this.last_error_code = "0";
			this.unsavedChangesExist = true;
			return "true";
		}
		else if (objProperty == "status")
		{
			this.objective_data[objNumber][2] = this.convertStatus(value); 
			this.last_error_code = "0";
			this.unsavedChangesExist = true;
			return "true";
		}		
		else if (objProperty == "comments")
		{
			if	(value.length > 4096) {
				value = value.substring(0,4096);
			}		
			this.objective_data[objNumber][3] = value; 
			this.last_error_code = "0";
			this.unsavedChangesExist = true;
			return "true";
		}
	}
	else if (name.match(this.regExpInteractions) && interactionSupport)
	{
		// get the number of the interaction and property to set
		var objSplit = name.split(".");
		var objNumber = objSplit[2];
		var objProperty = objSplit[3];

		// create the interaction if not exist yet			
		if (!this.interaction_data[objNumber]) {
			this.interaction_data[objNumber] = new Array(13);
			this.interaction_data[objNumber][0] = "";
			this.interaction_data[objNumber][1] = "";
			this.interaction_data[objNumber][2] = "";		
			this.interaction_data[objNumber][3] = "";
			this.interaction_data[objNumber][4] = "";
			this.interaction_data[objNumber][5] = "";
			this.interaction_data[objNumber][6] = "";
			this.interaction_data[objNumber][7] = "";							
			this.interaction_data[objNumber][8] = "";	
			this.interaction_data[objNumber][9] = 0;							
			this.interaction_data[objNumber][10] = new Array();
			this.interaction_data[objNumber][11] = 0;							
			this.interaction_data[objNumber][12] = new Array();	
			//if (this.interaction_count <= objNumber)								
				this.interaction_count++;
		}
			
		if (objProperty == "id")
		{
			if	(value.length > 256) {
				value = value.substring(0,256);
			}		
			this.interaction_data[objNumber][0] = value; 
			this.last_error_code = "0";
			this.unsavedChangesExist = true;
			return "true";
		}
		else if (objProperty == "time")
		{
			if	(value.length > 15) {
				value = value.substring(0,15);
			}		
			this.interaction_data[objNumber][1] = value; 
			this.last_error_code = "0";
			this.unsavedChangesExist = true;
			return "true";
		}
		else if (objProperty == "type")
		{
			this.interaction_data[objNumber][2] = this.convertInteractionTypeToId(value); 
			this.last_error_code = "0";          
			this.unsavedChangesExist = true;
			return "true";
		}
		else if (objProperty == "weighting")
		{
			if	(value.length > 10) {
				value = value.substring(0,10);
			}		
			this.interaction_data[objNumber][3] = value; 
			this.last_error_code = "0";
			this.unsavedChangesExist = true;
			return "true";
		}
		else if (objProperty == "student_response")
		{
			if	(value.length > 256) {
				value = value.substring(0,256);
			}		
			this.interaction_data[objNumber][4] = value; 
			this.last_error_code = "0";
			this.unsavedChangesExist = true;
			return "true";
		}		
		else if (objProperty == "result")
		{
			if	(value.length > 13) {
				value = value.substring(0,13);
			}		
			this.interaction_data[objNumber][5] = value; 
			this.last_error_code = "0";
			this.unsavedChangesExist = true;
			return "true";
		}
		else if (objProperty == "latency")
		{
			if	(value.length > 15) {
				value = value.substring(0,15);
			}		
			this.interaction_data[objNumber][6] = value; 
			this.last_error_code = "0";
			this.unsavedChangesExist = true;
			return "true";
		}		
		else if (objProperty == "description")
		{
			if	(value.length > 256) {
				value = value.substring(0,256);
			}		
			this.interaction_data[objNumber][7] = value; 
			this.last_error_code = "0";
			this.unsavedChangesExist = true;
			return "true";
		}
		else if (objProperty == "text")
		{
			if	(value.length > 1024) {
				value = value.substring(0,1024);
			}		
			this.interaction_data[objNumber][8] = value; 
			this.last_error_code = "0";
			this.unsavedChangesExist = true;
			return "true";
		}
		else if ((objProperty == "objectives") && (objSplit[5] == "id"))
		{
			//this is the interaction objectives count
			if (objSplit[4] >= this.interaction_data[objNumber][9])
				this.interaction_data[objNumber][9] ++;
			//this is the interaction objectives ids
			if	(value.length > 256) {
				value = value.substring(0,256);
			}			
			this.interaction_data[objNumber][10][objSplit[4]] = value;
			this.last_error_code = "0";
			this.unsavedChangesExist = true;
			return "true";
		}		
		else if ((objProperty == "correct_responses") && (objSplit[5] == "pattern"))
		{
			//this is the interaction correct responses count
			if (objSplit[4] >= this.interaction_data[objNumber][11])			
				this.interaction_data[objNumber][11] ++;
			//this is the interaction correct responses patterns	
			if	(value.length > 256) {
				value = value.substring(0,256);
			}
			this.interaction_data[objNumber][12][objSplit[4]] = value; 
			this.last_error_code = "0";
			this.unsavedChangesExist = true;
			return "true";
		}		
	}	
	
	this.last_error_code = "401";
	return "false";
}

function LMSGetValue(name){
	this.doLog("LMSGetValue(" + name + ")");
	try{
		testObj = this.bookmark;
	}catch(e){
		alert("Unable to retrieve course data. Your session may have timed out. Please close the course and log into the site again to continue.");
		return "";
	}
	if (this.communication_state != "running") {
		this.last_error_code = "301";
		return "false";
	} 
	else if(name == "cmi.core.lesson_location"){
		if (this.bookmark == "null")
			this.bookmark = "";
		this.last_error_code = "0";
		return this.bookmark;
	}
	else if (name == "cmi.core.student_name") {
		this.last_error_code = "0";
		return this.sname;
	}
	//update this to pull from a js array();
	else if(name == "cmi.core.lesson_status") {
		var convert_value = this.convertStatusToString(this.status);
		if (convert_value == "error"){
			this.last_error_code = "405"; //error incorrect data type
			this.doLog("status returned = " + convert_value);
			return "false";
		}else{
			this.doLog("status returned = " + convert_value);
			return convert_value;
		}
	}
	else if(name == "cmi.core.student_id"){
		this.last_error_code = "0";
		return this.uid;
	}
	else if(name == "cmi.core.total_time"){
		this.last_error_code = "0";
		return this.totalTime;
	}	
	else if(name == "cmi.core.score.raw"){
		this.last_error_code = "0";
		return this.score;
	}
	else if (name == "cmi.custom.grade") {
		this.last_error_code = "0";
		return this.grade;
	}
	else if(name == "cmi.core.lesson_mode"){
		var mode = "normal";
		if (this.lessonMode != null){
			mode = this.lessonMode;
			this.last_error_code = "0";
		}else{
			this.last_error_code = "401";
		}
		return mode;
	}
	else if(name == "cmi.suspend_data"){
		this.last_error_code = "0";
		return this.suspend_data;
	}
	else if(name == "cmi.launch_data"){
		this.last_error_code = "0";
		return this.launchData;
	}
	else if (name == "cmi.core._children")
	{
		this.last_error_code = "0";
		return "student_id,student_name,lesson_location,credit,lesson_status,entry,score,total_time,exit,session_time";
	}
	else if (name == "cmi._version"){
		this.last_error_code = "0";
		return this.api_version;
	}
	else if (name == "cmi.core.credit"){
		this.last_error_code = "0";
		return this.credit;
	}
	else if (name == "cmi.core.entry"){
		this.last_error_code = "0";
		return this.CMIEntry;
	}
	else if (name == "cmi.core.score._children")
	{
		this.last_error_code = "0";
		return "raw,min,max";
	}
	else if (name == "cmi.core.exit")
	{
		this.last_error_code = "404";  // write only
		return "false";
	}
	else if (name == "cmi.core.score.min")
	{
		this.last_error_code = "0";
		this.scoreMin;
	}
	else if (name == "cmi.core.score.max")
	{
		this.last_error_code = "0";
		return this.scoreMax;
	}
	else if (name == "cmi.objectives._children")
	{
		this.last_error_code = "0";
		return "id,score,status";
	}	
	else if (name == "cmi.objectives._count")
	{
		this.last_error_code = "0";
		return this.objective_count;
	}
	else if (name.match(this.regExpObjectives))
	{
		// get the number of the objective
		var objSplit = name.split(".");
		var objNumber = objSplit[2];
		var objProperty = objSplit[3];
		
		//make sure the objective being requested is there
		if (this.objective_data[objNumber] != null) {
			
			if (objProperty == "id" && this.objective_data[objNumber][0] != null)			
			{
				this.last_error_code = "0";
				return this.objective_data[objNumber][0];
			}
			else if (objProperty == "score" && objSplit[4] == "raw" && this.objective_data[objNumber][1] != null)			
			{
				this.last_error_code = "0";
				return this.objective_data[objNumber][1];
			}
			else if (objProperty == "status" && this.objective_data[objNumber][2] != null)			
			{
				var convert_value = this.convertStatusToString(this.objective_data[objNumber][2]);
				if (convert_value == "error"){
					this.last_error_code = "405"; //error incorrect data type
					this.doLog("status returned = " + convert_value);
					return "false";
				}else{
					this.doLog("status returned = " + convert_value);
					return convert_value;
				}		
			}		
			else if (objProperty == "comments" && this.objective_data[objNumber][3] != null)			
			{
				this.last_error_code = "0";
				return this.objective_data[objNumber][3];
			}
		}	
	}
	else if (name == "cmi.interactions._children")
	{
		this.last_error_code = "0";
		return "id,time,type,weighting,results,latency,correct_response,objective";
	}	
	else if (name == "cmi.interactions._count")
	{
		this.last_error_code = "0";
		return this.interaction_count;
	}	
	else if (name.match(this.regExpInteractions))
	{
		// get the number of the interaction
		var objSplit = name.split(".");
		var objNumber = objSplit[2];
		var objProperty = objSplit[3];

		if ((objProperty == "objectives") && (objSplit[4] == "_children"))			
		{
			this.last_error_code = "0";
			return "id";
		}				
		if ((objProperty == "objectives") && (objSplit[4] == "_count"))			
		{
			this.last_error_code = "0";
			
			if (this.interaction_data != null && this.interaction_data[objNumber] != null && this.interaction_data[objNumber][9] != null)
				return this.interaction_data[objNumber][9];	
			else
				return 0;		
		}
		if ((objProperty == "correct_responses") && (objSplit[4] == "_children"))		
		{
			this.last_error_code = "0";
			return "pattern";
		}		
		if ((objProperty == "correct_responses") && (objSplit[4] == "_count"))		
		{
			this.last_error_code = "0";
			if (this.interaction_data != null && this.interaction_data[objNumber] != null && this.interaction_data[objNumber][11] != null)
				return this.interaction_data[objNumber][11];	
			else
				return 0;			
		
		}		
		
	}	
	this.last_error_code = "401";
	return "";
}

function LMSCommit() {
	this.doLog("* LMSCommit()");
	if (this.communication_state != "running") {
		this.doLog("Will not committ - API not initialized.");
		this.last_error_code = "301";
		return "false";
	}else{
		var result = this.commitData(false);
		if (result == true){
			return "true";
		}else{
			return "false";
		}
	}	
}

function initCourse() {
	this.doLog("initCourse()");
	thisAPI = this;
	this.cuedCommits = 0
	this.commitsRunning = 0;
	this.commitData(false);
}

function commitData(override){
	//override = true;
	var pid = Math.random();
	this.doLog("Calling Commit - " + pid);
	var params = "&sid="+pid;
	params += "&uid=" + this.uid;
	params += "&cid=" + this.cid;
	params += "&Bookmark=" + this.bookmark;
	params += "&ElapsedTime=" + this.elapsedTime;
	params += "&TotalTime=" + this.totalTime;
	params += "&TimeOnly=false";
	params += "&Finished=" + this.finished;
	params += "&Status=" + this.status;
	params += "&Score=" + this.score;
	params += "&SuspendData=" + encodeURIComponent(this.suspend_data);
	params += "&SessionNumber=" + this.sessionNumber;
	params += "&StatusChange=" + this.statusChange;
	params += "&lastStatus=" + this.lastStatus;
	params += "&CMIExit=" + this.CMIExit;
	params += "&localefk=" + this.localeFK;
	params += "&localecourseid=" + this.localeCourseId;
	params += "&isNew=" + this.isNew;
	params += "&LessonMode=" + this.lessonMode;
	params += "&attemptIncrement=" + this.attemptIncrement;
	params += "&isSession=" + this.isSession;
	params += "&objectiveCount=" + this.objective_count;
	if (this.objective_count > 0){
		for (var nObj = 0; nObj < this.objective_count; nObj++){
			params += "&objective_" + nObj + "_id=" + encodeURIComponent(this.objective_data[nObj][0]);
			params += "&objective_" + nObj + "_rawscore=" + encodeURIComponent(this.objective_data[nObj][1]);
			params += "&objective_" + nObj + "_status=" + this.objective_data[nObj][2];			
			params += "&objective_" + nObj + "_comments=" + encodeURIComponent(this.objective_data[nObj][3]);
		}
	}
	
	params += "&interactionCount=" + this.interaction_count;
	if (this.interaction_count > 0){
		for (var nObj = 0; nObj < this.interaction_count; nObj++){
			if (this.interaction_data[nObj] != null) {
				params += "&interaction_" + nObj + "_id=" + encodeURIComponent(this.interaction_data[nObj][0]);
				params += "&interaction_" + nObj + "_time=" + encodeURIComponent(this.interaction_data[nObj][1]);
				params += "&interaction_" + nObj + "_type=" + this.interaction_data[nObj][2];
				params += "&interaction_" + nObj + "_weighting=" + encodeURIComponent(this.interaction_data[nObj][3]);
				params += "&interaction_" + nObj + "_student_response=" + encodeURIComponent(this.interaction_data[nObj][4]);			
				params += "&interaction_" + nObj + "_result=" + encodeURIComponent(this.interaction_data[nObj][5]);
				params += "&interaction_" + nObj + "_latency=" + encodeURIComponent(this.interaction_data[nObj][6]);
				params += "&interaction_" + nObj + "_description=" + encodeURIComponent(this.interaction_data[nObj][7]);
				params += "&interaction_" + nObj + "_text=" + encodeURIComponent(this.interaction_data[nObj][8]);
				//the interaction objectives
				params += "&interaction_" + nObj + "_objective_count=" + this.interaction_data[nObj][9];
				if (this.interaction_data[nObj][9] > 0){
					for (var xObj = 0; xObj < this.interaction_data[nObj][9]; xObj++){
						params += "&interaction_" + nObj + "_objective_" + xObj + "_id=" + encodeURIComponent(this.interaction_data[nObj][10][xObj]);
						
					}
				}	
				//the interaction correct responses	
				params += "&interaction_" + nObj + "_correct_response_count=" + this.interaction_data[nObj][11];			
				if (this.interaction_data[nObj][11] > 0){
					for (var yObj = 0; yObj < this.interaction_data[nObj][11]; yObj++){
						params += "&interaction_" + nObj + "_correct_response_" + yObj + "_pattern=" + encodeURIComponent(this.interaction_data[nObj][12][yObj]);
						
					}
				}
			} else {
				nObj = this.interaction_count + 10;
			}					
			
		}
	}	
	
	this.doLog("commit data - commits running: " + this.commitsRunning);
	if (this.commitsRunning > 0 && override != true){
		this.cuedCommits ++;
		this.doLog("Cueing the commit - params for cued commit: " + params);
		return true;
	}
	
 	this.doLog("Tracking params being sent to course_commit: " + params);
 	//xmlHttp=this.GetXmlHttpObject();
 	xmlHttp = GetXmlHttpObject();
	if (xmlHttp==null){
		this.doLog("Browser does not support HTTP Request");
		alert ("Browser does not support HTTP Request");
		return false;
	}
	
	this.commitsRunning ++;
	
	if (this.statusChange == 1)
		xmlHttp.onreadystatechange=this.handleResultsStatusRefresh ;
	else if (this.scoreChanged == true)
		xmlHttp.onreadystatechange=this.handleResultsScoreRefresh ;
	else
 		xmlHttp.onreadystatechange=this.handleResults ;
 	xmlHttp.open("POST",this.commitPage,true);
 	xmlHttp.setRequestHeader("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8");
 	xmlHttp.send(params);
 	
 	//update properties to reflect the commit
 	this.unsavedTime = false;
 	this.attemptIncrement = 0; //clear attempt increment value after saving first time
	this.isNew = "false"; //clear new flag after saving first time
	this.statusChange = 0; //reset changed status flag
	this.scoreChanged = false; //reset score change flag
	this.lastStatus = this.status; //set lastStatus to latest status saved
	this.unsavedChangesExist = false;
	
	return true;
}

//only called from LMSFinish to save final time if necessary
function commitTime() {
	this.doLog("commitTime()");
	var params = "&sid="+Math.random();
	params += "&uid=" + this.uid;
	params += "&cid=" + this.cid;
	params += "&SessionNumber=" + this.sessionNumber;
	params += "&localefk=" + this.localeFK;
	params += "&localecourseid=" + this.localeCourseId;
	params += "&isNew=false";
	params += "&LessonMode=" + this.lessonMode;
	params += "&attemptIncrement=0";
	params += "&isSession=" + this.isSession;
	params += "&ElapsedTime=" + this.elapsedTime;
	params += "&TotalTime=" + this.totalTime;
	params += "&TimeOnly=true";
 	this.doLog("Tracking params being sent to time commit: " + params);
 	//xmlHttp=this.GetXmlHttpObject();
 	xmlHttp = GetXmlHttpObject();
	if (xmlHttp==null){
		alert ("Browser does not support HTTP Request");
		return false;
	}
 	xmlHttp.onreadystatechange=this.handleResults ;
 	//xmlHttp.onreadystatechange=handleResults ;
 	xmlHttp.open("POST",this.commitPage,true);
 	xmlHttp.setRequestHeader("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8");
 	xmlHttp.send(params);
 	this.unsavedTime = false;
	return true;
}

function GetXmlHttpObject(){ 
	var objXMLHttp=null;
	if(window.XMLHttpRequest){
		objXMLHttp=new XMLHttpRequest();
	}else if(window.ActiveXObject){
		objXMLHttp=new ActiveXObject("Microsoft.XMLHTTP");
	}
	return objXMLHttp
}

function handleResults(){ 
	if (xmlHttp.readyState==4 || xmlHttp.readyState=="complete"){
		if (xmlHttp.status != 200)
			thisAPI.doLog("Commit error - status: " + xmlHttp.status);
		var result = xmlHttp.responseText;
		var _API = getAPICID(result);
		if (_API == null){
			_API = thisAPI;
			_API.doLog("could not retrieve the proper API - using master API");
		}else{
			//_API.doLog("Found proper API...");
		}
		try{
			_API.doLog("> Commit Complete, Results: " + result + ", cued commits: " + _API.cuedCommits);
			//_API.printAPI();
			if (result.indexOf("[true]") > -1){
				_API.doLog("Response indicates a refresh is required");
				_API.sendRefresh();
			}
			_API.commitsRunning --;
			if (_API.cuedCommits > 0){
				_API.doLog("Calling commit to process cued commit");
				_API.commitData(false);
				_API.cuedCommits --;
			}
		}catch(e){
			_API.doLog("Erorr using API following commit: " + e);
		}
	}
}

function handleResultsStatusRefresh(){
	if (xmlHttp.readyState==4 || xmlHttp.readyState=="complete"){
		if (xmlHttp.status != 200)
			thisAPI.doLog("Commit error - status: " + xmlHttp.status);
		var result = xmlHttp.responseText;
		var _API = getAPICID(result);
		if (_API == null){
			_API = thisAPI;
			_API.doLog("could not retrieve the proper API - using master API");
		}else{
			//_API.doLog("Found proper API...");
		}
		try{
			_API.doLog("> Commit Complete - Status Refresh, Results: " + result + ", cued commits: " + _API.cuedCommits);
			//_API.printAPI();
			_API.doLog("Sending Refresh...");
			_API.sendRefresh();
			_API.commitsRunning --;
			if (_API.cuedCommits > 0){
				_API.doLog("Calling commit to process cued commit");
				_API.commitData(false);
				_API.cuedCommits --;
			}
		}catch(e){
			_API.doLog("Erorr using API following commit: " + e);
		}
	}
}

function handleResultsScoreRefresh(){
	if (xmlHttp.readyState==4 || xmlHttp.readyState=="complete"){
		if (xmlHttp.status != 200)
			thisAPI.doLog("Commit error - status: " + xmlHttp.status);
		var result = xmlHttp.responseText;
		var _API = getAPICID(result);
		if (_API == null){
			_API = thisAPI;
			_API.doLog("could not retrieve the proper API - using master API");
		}else{
			//_API.doLog("Found proper API...");
		}
		try{
			_API.doLog("> Commit Complete - Score Refresh, Results: " + result + ", cued commits: " + _API.cuedCommits);
			//_API.printAPI();
			_API.doLog("Sending Refresh...");
			_API.sendRefresh();
			_API.commitsRunning --;
			if (_API.cuedCommits > 0){
				_API.doLog("Calling commit to process cued commit");
				_API.commitData(false);
				_API.cuedCommits --;
			}
		}catch(e){
			_API.doLog("Erorr using API following commit: " + e);
		}
	} 
}

function getAPICID(result){
	var ret = null;
	if (result != null && result != ""){
		resArray1 = new Array();
		resArray1 = result.split("[");
		if (resArray1 != null && resArray1.length > 0 && resArray1[1]){
			var resArray2 = resArray1[1].split("]");
			if (resArray2 != null && resArray2.length > 0){
				if(masterAPI && masterAPI.APIs && masterAPI.APIs[resArray2[0]])
					ret = masterAPI.APIs[resArray2[0]];
			}
		}
	}
	return ret;
}

function LMSFinish() {
	this.doLog("** LMSFinish()");
	if (!this.LMSFinishCalled){
		this.finished = "true";
		if (this.communication_state != "running") {
			this.last_error_code = "301";
			return "false";	
		}else {
			var result = "true";
			API.openAPIs = (API.openAPIs - 1);
			var str = "l" + this.cid + "l";
			var re = new RegExp(str,"g");
			API.APIList = API.APIList.replace(re,"");
			var commitReady = (this.commitsRunning < 1 && this.cuedCommits < 1);
			var refreshDone = false;
			if (commitReady && this.unsavedTime){
				this.doLog("LMSFinish saving time");
				this.commitTime();
			}else if (commitReady){
				this.doLog("LMSFinish sending refresh");
				refreshDone = this.sendRefresh();
				if (!refreshDone)
					this.doLog("LMSFinish refresh unsuccessful");
			}else{
				this.doLog("LMSFinish NOT sending refresh");
			}
			this.LMSFinishCalled = true;
			if (this.course_type == "1" || this.course_type == "0" || this.course_type == "5") // AICC, SCORM, Scorecard courses
			{
				this.communication_state == "terminated";
			}
			setTimeout('sweep('+this.cid+')',20000);	
			return result;
		}
	}else{
		return "false";
	}
}

//called on onbeforeunload event of the coursewrapper frameset
function checkFinish(){
	this.doLog("checkFinish() - forceLMSFinish = " + this.forceLMSFinish);
	if (this.forceLMSFinish == true){
		if (!this.LMSFinishCalled)
			return this.LMSFinish();
		else
			return "true";
	}else{
		return "true";
	}
}

function LMSGetLastError() {
	this.doLog("LMSGetLastError() - returning: " + this.last_error_code);
	return this.last_error_code;
}

function LMSGetErrorString(error_code) {
	this.doLog("LMSGetErrorString(" + error_code + ")");
	switch(error_code) {
		case "101":
			return "Error "+error_code+": General exception";
		case "201":
			return "Error "+error_code+": Invalid argument error";
		case "202":
			return "Error "+error_code+": Element cannot have children";
		case "203":
			return "Error "+error_code+": Element not an array - cannot have count";
		case "301":
			return "Error "+error_code+": Not initialized";
		case "401": 
			return "Error "+error_code+": Not implemented error";
		case "402":
			return "Error "+error_code+": Invalid set value, element is a keyword";
		case "403":
			return "Error "+error_code+": Element is read only";
		case "404":
			return "Error "+error_code+": Element is write only";
		case "405":
			return "Error "+error_code+": Incorrect Data Type";
		default:
			return "Error "+error_code+": Unknown Error";	
	}
}

function LMSGetDiagnostic(value) {
	this.doLog("LMSGetDiagnostic(" + value + ")");
	return "";
}

//this is the list of pages that will be refreshed if they are displayed when sendRefresh() is called
//note that this declaration is not used - for reference only
//refreshPages = new Array("home.jsp","certification_requirements.jsp","certification_listing.jsp","curriculum_requirements.jsp","curriculum_listing.jsp","transcript.jsp");

//this function is called to refresh the app to show updated course progress
function sendRefresh(){
	//alert("sendRefresh() - top.master = " + top.master);
	this.doLog("sendRefresh()");
	var found = false;
	var foundMaster = false;
	if(top.master){
		try{
			top.master.refreshLMS();
		}catch(e){
			//do nothing
		}
	}
	if (this.winOpener){
		found = false;
		try{
			if (!this.winOpener.closed)
				found = true;
		}catch(e){ 
			//do nothing
		}
		if (found){
			foundMaster = false;
			try{
				if(this.winOpener.top.master)
					foundMaster = true;
			}catch(e){ 
				//do nothing
			}
			if(foundMaster){
				try{
					this.winOpener.top.master.refreshLMS();
				}catch(e){
					//do nothing
				}
			}else{
				try{
					this.winOpener.refreshLMS();
				}catch(e){
					//do nothing
				}
				try{
					this.winOpener.top.refreshLMS();
				}catch(e){
					//do nothing
				}
			}
			//check to see if the course was launched from another window
			//and refresh the main window
			var foundTop = false;
			try{
				if (this.winOpener.top)
					foundTop = true;
			}catch(e){
				//do nothing
			}
			if (foundTop){
				if (this.winOpener.top.opener){
					found = false;
					try{
						if (!this.winOpener.top.opener.closed)
							found = true;
					}catch(e){ 
						//do nothing
					}
					if (found){
						foundMaster = false;
						try{
							if(this.winOpener.top.opener.top.master)
								foundMaster = true;
						}catch(e){ 
							//do nothing
						}
						if(foundMaster){
							try{
								this.winOpener.top.opener.top.master.refreshLMS();
							}catch(e){
								//do nothing
							}
						}else if (this.winOpener.top.opener.top){
							try{
								this.winOpener.top.opener.refreshLMS();
							}catch(e){
								//do nothing
							}
						}
					}
				}
			}
		}
	}else{
		this.doLog("Cannot locate opening window for refresh.");
	}
	return true;
}

//Utility functions
function convertStatus(value) {
	if (this.statusInt[value] != null && this.statusInt[value].typeOf == "undefined")
		return "error";
	else if (this.statusInt[value] == null)
		return "error";
	else
		return this.statusInt[value];
}
function convertStatusToString(value) {
	if (this.statusString[value] != null && this.statusString[value].typeOf == "undefined")
		return "error";
	else if (this.statusString[value] == null)
		return "error";
	else
		return this.statusString[value];
}

function convertInteractionTypeToId(value) {
	if (this.interactionTypeId[value] != null && this.interactionTypeId[value].typeOf == "undefined")
		return "error";
	else if (this.interactionTypeId[value] == null)
		return "error";
	else
		return this.interactionTypeId[value];
}
function convertInteractionTypeFromId(value) {
	if (this.interactionType[value] != null && this.interactionType[value].typeOf == "undefined")
		return "error";
	else if (this.interactionType[value] == null)
		return "error";
	else
		return this.interactionTypeId[value];
}

function isStatusComplete(value){
	if (this.statusComplete[value].typeOf == "undefined")
		return false;
	else if (this.statusComplete[value] == null)
		return false;
	else if (this.statusComplete[value] == 1)
		return true;
	else
		return false;
}

//debugging functions
function startDebug(){
	if (this.debug == true){
		this.dbWin = window.open(this.applicationbase + "/logicTrak/API_output.htm","APIOutput","width=400,resizable=1,scrollbars=yes");
		return this.dbWin;
	}
}
function logReady(){
	if (this.debug == true && this.dbWin != null && !this.dbWin.closed && this.dbWin.logCall)
		return true;
	else
		return false;
}
function doLog(str){
	if(this.debug == true){
		if (this.logReady() == true){
			try{
				this.dbWin.logCall(str);
			}catch (e){
				alert("Could not log debug entry. Error: " + e + "\nLog Entry: " + str);
			}
		}else{
			this.debugCue += str + " || ";
		}
	}
}

function printAPI(){
	this.doLog("Current API Settings **************************");
	this.doLog("CMIExit = " + this.CMIExit);
	this.doLog("CMIEntry = " + this.CMIEntry);
	this.doLog("credit = " + this.credit);
	this.doLog("scoreMin = " + this.scoreMin);
	this.doLog("scoreMax = " + this.scoreMax);
	this.doLog("masteryScore = " + this.masteryScore);
	this.doLog("score = " + this.score);
	this.doLog("bookmark = " + this.bookmark);
	this.doLog("suspend data = " + this.suspend_data);

	this.doLog("student name = " + this.sname);
	this.doLog("student id = " + this.uid);
	this.doLog("course id = " + this.cid);
	this.doLog("lesson mode = " + this.lessonMode);
	this.doLog("status = " + this.status);
	this.doLog("last error code = " + this.last_error_code);
	this.doLog("objective count = " + this.objective_count);
	this.doLog("objective data = " + this.objective_data);
	this.doLog("interaction count = " + this.interaction_count);
	this.doLog("interaction data = " + this.interaction_data);	
	this.doLog("API version = " + this.api_version);
	this.doLog("elapsed time = " + this.elapsedTime);
	this.doLog("total time = " + this.totalTime);
	this.doLog("launch data = " + this.launchData);
	this.doLog("grade = " + this.grade);
	this.doLog("attempt increment = " + this.attemptIncrement);
	this.doLog("isNew = " + this.isNew);
	this.doLog("session number = " + this.sessionNumber);
	this.doLog("locale id = " + this.localeFK);
	this.doLog("locale course id = " + this.localeCourseId);
	this.doLog("is session = " + this.isSession);
	
	this.doLog("winOpener = " + this.winOpener);
	this.doLog("newLMSWin = " + this.newLMSWin);
	this.doLog("application base = " + this.applicationbase);
	this.doLog("commit page = " + this.commitPage);
	this.doLog("dbWin = " + this.dbWin);
	this.doLog("debug = " + this.debug);
	this.doLog("debug cue = " + this.debugCue);
	this.doLog("course type = " + this.course_type);
	this.doLog("communication state = " + this.communication_state);
	this.doLog("unsaved changes exist = " + this.unsavedChangesExist);
	this.doLog("LMSFinish called = " + this.LMSFinishCalled);
	this.doLog("finished = " + this.finished);
	this.doLog("status change = " + this.statusChange);
	this.doLog("score changed = " + this.scoreChanged);
	this.doLog("last status = " + this.lastStatus);
	this.doLog("status int = " + this.statusInt);
	this.doLog("status string = " + this.statusString);
	this.doLog("status complete = " + this.statusComplete);
	this.doLog("preventCompletionRetraction = " + this.preventCompletionRetraction);
	this.doLog("forceLMSFinish = " + this.forceLMSFinish);
	this.doLog("commits running = " + this.commitsRunning);
	this.doLog("cued commits = " + this.cuedCommits);
	this.doLog("unsaved time = " + this.unsavedTime);
	this.doLog("Open API Instances = " + API.openAPIs);
	this.doLog("API List = " + API.APIList);
	this.doLog("Last API Id = " + API.lastAPIId);
	this.doLog("End API Settings **************************");
}

//create the API object
var API = new APIAdapter();
//global reference
var thisAPI = API;
var masterAPI = API;
var masterWin = this.window;
function sweep(n){
	if (API.APIs){
		if (API.APIs[n]){
			if (API.APIs[n].cuedCommits > 0){
				API.APIs[n].doLog("Sweeper: there are still cued commits for API with course id " + n + " , calling commit again with override.");
				API.APIs[n].commitData(true);
			}else{
				API.APIs[n].doLog("Sweeper: no remaining cued commits for API with course id " + n + " , no action required.");
			}
		}
	}
}